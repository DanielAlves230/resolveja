import { agentConfig, modelSpecsFromEnv } from './agent/config.ts';
import { checkDescription } from './agent/guardrails.ts';
import { createLogger, newTraceId, usageLog } from './agent/log.ts';
import { openAiCompatibleModel } from './agent/models.ts';
import { createRouter } from './agent/router.ts';
import { ruleBasedTriage } from './agent/rules.ts';
import { cleanText } from './agent/text.ts';
import { runTriageAgent } from './agent/triage.ts';
import { catalogSource } from './catalog-source.ts';
import { authenticate, CORS, json, withinRateLimit, type HandlerDeps } from './http.ts';

export { resetRateLimit, type HandlerDeps } from './http.ts';

/**
 * POST /triage  { description: string, address?: string }
 *  200 { triage, meta: { source: 'ia' | 'regras', model, steps, ms, trace } }
 *  400 entrada inválida · 401 sem login · 429 pedidos demais · 500 erro inesperado
 *
 * O mesmo handler roda na Edge Function (Deno) e no servidor local (Node):
 * só usa Request, Response e fetch.
 */

export async function handleTriage(req: Request, deps: HandlerDeps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' });

  const trace = newTraceId();
  const log = createLogger(trace, deps.sink);
  const started = Date.now();

  const auth = await authenticate(req, deps, 'a triagem');
  if (auth instanceof Response) {
    log('auth_failed', { status: auth.status });
    return auth;
  }
  if (!withinRateLimit(`triage:${auth.userId}`, agentConfig.requestsPerMinute)) {
    log('rate_limited', { user: auth.userId.slice(0, 8) });
    return json(429, { error: 'Muitas análises seguidas. Espere um minuto e tente de novo.', trace });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return json(400, { error: 'Envie um JSON com o campo "description".', trace });
  const description = checkDescription(body.description);
  if (!description.ok) return json(400, { error: description.error, trace });
  const address = typeof body.address === 'string' ? cleanText(body.address, agentConfig.maxAddressChars) || undefined : undefined;

  log('request', { user: auth.userId.slice(0, 8), chars: description.value.length, description: description.value.slice(0, 200) });

  const models = deps.models ?? modelSpecsFromEnv(deps.env).map((spec) => openAiCompatibleModel(spec, deps.fetchImpl));
  if (models.length > 0) {
    try {
      const run = await runTriageAgent({ description: description.value, address }, { router: createRouter(models, log), log, source: catalogSource });
      const ms = Date.now() - started;
      log('triage_done', {
        source: 'ia',
        model: run.model,
        steps: run.steps,
        tool_calls: run.toolCalls,
        ...usageLog(run.usage),
        ms,
        category: run.value.category,
        urgency: run.value.urgency,
        out_of_scope: run.value.outOfScope,
      });
      return json(200, { triage: run.value, meta: { source: 'ia', model: run.model, steps: run.steps, ms, trace } });
    } catch (err) {
      log('agent_failed', { error: err instanceof Error ? `${err.name}: ${err.message}` : String(err) });
    }
  } else {
    log('no_models_configured');
  }

  // Plano B: sem modelo disponível, a triagem por palavras-chave responde.
  try {
    const triage = await ruleBasedTriage(description.value, catalogSource);
    const ms = Date.now() - started;
    log('triage_done', { source: 'regras', ms, category: triage.category, urgency: triage.urgency });
    return json(200, { triage, meta: { source: 'regras', model: null, steps: 0, ms, trace } });
  } catch (err) {
    log('fallback_failed', { error: String(err) });
    return json(500, { error: 'Não foi possível analisar agora. Tente de novo em instantes.', trace });
  }
}
