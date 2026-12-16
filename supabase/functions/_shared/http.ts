import type { ChatModel } from './agent/types.ts';

/**
 * Peças HTTP comuns às funções (triage e chat): CORS, respostas JSON,
 * login no Supabase Auth e limite de pedidos por minuto.
 * Só usa Request, Response e fetch, então roda no Deno e no Node.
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

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

/** Pedidos recentes por chave (função + usuário), para o limite por minuto. */
const recentRequests = new Map<string, number[]>();

export function resetRateLimit() {
  recentRequests.clear();
}

export function withinRateLimit(key: string, perMinute: number, now = Date.now()): boolean {
  const recent = (recentRequests.get(key) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= perMinute) {
    recentRequests.set(key, recent);
    return false;
  }
  recentRequests.set(key, [...recent, now]);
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
export async function authenticate(req: Request, deps: HandlerDeps, feature: string): Promise<{ userId: string } | Response> {
  if (deps.auth === 'none') return { userId: 'local-dev' };

  const url = deps.env('SUPABASE_URL');
  const key = publishableKey(deps.env);
  if (!url || !key) return json(500, { error: 'Servidor sem a configuração do Supabase.' });

  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: `Entre na sua conta para usar ${feature}.` });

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
  if (typeof user?.id !== 'string') return json(401, { error: `Sua sessão expirou. Entre de novo para usar ${feature}.` });
  return { userId: user.id };
}
