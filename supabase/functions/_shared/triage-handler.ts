import { agentConfig, modelSpecsFromEnv } from './agent/config.ts';
import { checkDescription, cleanText } from './agent/guardrails.ts';
import { createLogger, newTraceId } from './agent/log.ts';
import { runTriageAgent } from './agent/loop.ts';
import { openAiCompatibleModel } from './agent/models.ts';
import { createRouter } from './agent/router.ts';
import { ruleBasedTriage } from './agent/rules.ts';
import type { ChatModel } from './agent/types.ts';

/**
 * POST /triage  { description: string, address?: string }
 *  200 { triage, meta: { source: 'ia' | 'regras', model, steps, ms, trace } }
 *  400 entrada inválida · 401 sem login · 429 pedidos demais · 500 erro inesperado
 *
 * O mesmo handler roda na Edge Function (Deno) e no servidor local (Node):
 * só usa Request, Response e fetch.
 */

export type HandlerDeps = {
  env: (key: string) => string | undefined;
  /** 'supabase' exige usuário logado (produção). 'none' só no servidor local de desenvolvimento. */
  auth: 'supabase' | 'none';
  /** Para testes: modelos falsos no lugar dos reais. */
  models?: ChatModel[];
  fetchImpl?: typeof fetch;
  sink?: (line: string) => void;
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

/** Pedidos recentes por usuário, para o limite por minuto. */
const recentRequests = new Map<string, number[]>();

export function resetRateLimit() {
  recentRequests.clear();
}

function withinRateLimit(userId: string, now = Date.now()): boolean {
  const recent = (recentRequests.get(userId) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= agentConfig.requestsPerMinute) {
    recentRequests.set(userId, recent);
    return false;
  }
  recentRequests.set(userId, [...recent, now]);
  return true;
}

/** Chave pública do projeto: o formato novo (SUPABASE_PUBLISHABLE_KEYS) ou o antigo (anon). */
function publishableKey(env: HandlerDeps['env']): string | undefined {
  const raw = env('SUPABASE_PUBLISHABLE_KEYS');
  if (raw) {
    try {
      const key = JSON.parse(raw)?.default;
      if (typeof key === 'string' && key) return key;
    } catch {
      // formato inesperado: tenta a chave antiga
    }
  }
  return env('SUPABASE_ANON_KEY');
}

/**
 * Confere com o Supabase Auth que o token é de um usuário logado. A chave pública
 * sozinha passa pelo verify_jwt do Supabase, então esta checagem é a que barra
 * quem não tem conta.
 */
async function authenticate(req: Request, deps: HandlerDeps): Promise<{ userId: string } | Response> {
  if (deps.auth === 'none') return { userId: 'local-dev' };

  const url = deps.env('SUPABASE_URL');
  const key = publishableKey(deps.env);
  if (!url || !key) return json(500, { error: 'Servidor sem a configuração do Supabase.' });

  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: 'Entre na sua conta para usar a triagem.' });

  let res: Response;
  try {
    res = await (deps.fetchImpl ?? fetch)(`${url}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: key },
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    return json(503, { error: 'Não foi possível verificar sua conta agora. Tente de novo.' });
  }
  const user = res.ok ? await res.json().catch(() => null) : null;
  if (typeof user?.id !== 'string') return json(401, { error: 'Sua sessão expirou. Entre de novo para usar a triagem.' });
  return { userId: user.id };
}

export async function handleTriage(req: Request, deps: HandlerDeps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' });

  const trace = newTraceId();
  const log = createLogger(trace, deps.sink);
  const started = Date.now();

  const auth = await authenticate(req, deps);
  if (auth instanceof Response) {
    log('auth_failed', { status: auth.status });
    return auth;
  }
  if (!withinRateLimit(auth.userId)) {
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
      const run = await runTriageAgent({ description: description.value, address }, { router: createRouter(models, log), log });
      const ms = Date.now() - started;
      log('triage_done', {
        source: 'ia',
        model: run.model,
        steps: run.steps,
        tool_calls: run.toolCalls,
        ms,
        category: run.triage.category,
        urgency: run.triage.urgency,
        out_of_scope: run.triage.outOfScope,
      });
      return json(200, { triage: run.triage, meta: { source: 'ia', model: run.model, steps: run.steps, ms, trace } });
    } catch (err) {
      log('agent_failed', { error: err instanceof Error ? `${err.name}: ${err.message}` : String(err) });
    }
  } else {
    log('no_models_configured');
  }

  // Plano B: sem modelo disponível, a triagem por palavras-chave responde.
  try {
    const triage = ruleBasedTriage(description.value);
    const ms = Date.now() - started;
    log('triage_done', { source: 'regras', ms, category: triage.category, urgency: triage.urgency });
    return json(200, { triage, meta: { source: 'regras', model: null, steps: 0, ms, trace } });
  } catch (err) {
    log('fallback_failed', { error: String(err) });
    return json(500, { error: 'Não foi possível analisar agora. Tente de novo em instantes.', trace });
  }
}
