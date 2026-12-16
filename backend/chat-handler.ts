import { ruleBasedTriage } from './agent/rules.ts';
import { runChatAgent, sanitizeHistory, type ChatReply } from './agent/chat.ts';
import { chatConfig, modelSpecsFromEnv } from './agent/config.ts';
import { createLogger, newTraceId, usageLog } from './agent/log.ts';
import { openAiCompatibleModel } from './agent/models.ts';
import { createRouter } from './agent/router.ts';
import { cleanText } from './agent/text.ts';
import { catalogSource } from './catalog-source.ts';
import { authenticate, CORS, json, withinRateLimit, type HandlerDeps } from './http.ts';

/**
 * POST /chat  { messages: [{ role: 'user' | 'assistant', content }], previousReply? }
 *  previousReply: a resposta que o cliente quer trocar ("Outra resposta")
 *  200 { reply, cards: [{ id, reason }], meta: { source: 'ia' | 'regras', model, steps, ms, trace } }
 *  400 histórico inválido · 401 sem login · 429 mensagens demais · 500 erro inesperado
 */

/** Plano B sem IA: se a mensagem parece um problema, usa a triagem por palavras-chave. */
async function fallbackReply(lastMessage: string): Promise<ChatReply> {
  const t = await ruleBasedTriage(lastMessage, catalogSource);
  if (t.outOfScope || !t.category) {
    return {
      reply: 'O assistente está fora do ar agora. Enquanto isso, você pode buscar o serviço na aba Início.',
      cards: [],
    };
  }
  const tip = t.safetyTip ? ` ${t.safetyTip}` : '';
  return {
    reply: `O assistente está fora do ar agora, mas pelo que você contou parece serviço de ${t.category.toLowerCase()}.${tip} Estes profissionais podem ajudar:`,
    cards: t.professionals,
  };
}

export async function handleChat(req: Request, deps: HandlerDeps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' });

  const trace = newTraceId();
  const log = createLogger(trace, deps.sink);
  const started = Date.now();

  const auth = await authenticate(req, deps, 'o assistente');
  if (auth instanceof Response) {
    log('auth_failed', { status: auth.status });
    return auth;
  }
  if (!withinRateLimit(`chat:${auth.userId}`, chatConfig.requestsPerMinute)) {
    log('rate_limited', { user: auth.userId.slice(0, 8) });
    return json(429, { error: 'Muitas mensagens seguidas. Espere um minuto e tente de novo.', trace });
  }

  const body = await req.json().catch(() => null);
  const history = sanitizeHistory(body?.messages);
  if (!history.ok) return json(400, { error: history.error, trace });
  const last = history.value[history.value.length - 1].content;
  const previousReply = typeof body.previousReply === 'string' ? cleanText(body.previousReply, chatConfig.maxReplyChars) : '';

  log('chat_request', { user: auth.userId.slice(0, 8), turns: history.value.length, redo: previousReply.length > 0, message: last.slice(0, 200) });

  const models = deps.models ?? modelSpecsFromEnv(deps.env).map((spec) => openAiCompatibleModel(spec, deps.fetchImpl));
  if (models.length > 0) {
    try {
      const run = await runChatAgent(history.value, { router: createRouter(models, log), log, source: catalogSource, previousReply });
      const ms = Date.now() - started;
      log('chat_done', { source: 'ia', model: run.model, steps: run.steps, tool_calls: run.toolCalls, cards: run.value.cards.length, ...usageLog(run.usage), ms });
      return json(200, { ...run.value, meta: { source: 'ia', model: run.model, steps: run.steps, ms, trace } });
    } catch (err) {
      log('agent_failed', { error: err instanceof Error ? `${err.name}: ${err.message}` : String(err) });
    }
  } else {
    log('no_models_configured');
  }

  try {
    const { reply, cards } = await fallbackReply(last);
    const ms = Date.now() - started;
    log('chat_done', { source: 'regras', cards: cards.length, ms });
    return json(200, { reply, cards, meta: { source: 'regras', model: null, steps: 0, ms, trace } });
  } catch (err) {
    log('fallback_failed', { error: String(err) });
    return json(500, { error: 'Não foi possível responder agora. Tente de novo em instantes.', trace });
  }
}
