import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { resetCooldowns } from '../supabase/functions/_shared/agent/router.ts';
import { handleTriage, resetRateLimit, type HandlerDeps } from '../supabase/functions/_shared/triage-handler.ts';
import { happyPath, rateLimited, scriptedModel } from './helpers.ts';

const noEnv = () => undefined;
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://local/triage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

let logs: { event: string }[] = [];
const deps = (extra: Partial<HandlerDeps> = {}): HandlerDeps => ({
  env: noEnv,
  auth: 'none',
  sink: (line) => logs.push(JSON.parse(line)),
  ...extra,
});

beforeEach(() => {
  resetCooldowns();
  resetRateLimit();
  logs = [];
});

describe('handler HTTP da triagem', () => {
  test('responde ao preflight de CORS', async () => {
    const res = await handleTriage(new Request('http://local/triage', { method: 'OPTIONS' }), deps());
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
  });

  test('só aceita POST', async () => {
    assert.equal((await handleTriage(new Request('http://local/triage'), deps())).status, 405);
  });

  test('JSON quebrado ou descrição vazia: 400 com mensagem para o cliente', async () => {
    assert.equal((await handleTriage(post('{quebrado'), deps())).status, 400);
    const res = await handleTriage(post({ description: '  ' }), deps());
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /problema/);
  });

  test('com modelo: responde com a triagem da IA e registra o log', async () => {
    const res = await handleTriage(post({ description: 'A pia está vazando' }), deps({ models: [scriptedModel('fake:a', happyPath())] }));
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.meta.source, 'ia');
    assert.equal(body.meta.model, 'fake:a');
    assert.equal(body.triage.category, 'Encanador');
    assert.ok(logs.some((l) => l.event === 'triage_done'));
  });

  test('sem chave de IA: plano B por palavras-chave', async () => {
    const res = await handleTriage(post({ description: 'A pia está vazando' }), deps());
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.meta.source, 'regras');
    assert.equal(body.triage.category, 'Encanador');
  });

  test('todos os modelos sem cota: plano B, sem erro para o cliente', async () => {
    const res = await handleTriage(post({ description: 'A pia está vazando' }), deps({ models: [scriptedModel('fake:a', [rateLimited()])] }));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).meta.source, 'regras');
    assert.ok(logs.some((l) => l.event === 'agent_failed'));
  });

  test('limite de pedidos por minuto', async () => {
    let last = 0;
    for (let i = 0; i < 9; i++) last = (await handleTriage(post({ description: 'A pia está vazando' }), deps())).status;
    assert.equal(last, 429);
  });
});

describe('login no Supabase', () => {
  const env = (key: string) =>
    ({ SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_x"}' })[key];
  const authFetch = (status: number) =>
    (async (url: string | URL | Request, init?: RequestInit) => {
      assert.equal(String(url), 'https://proj.supabase.co/auth/v1/user');
      assert.equal(new Headers(init?.headers).get('apikey'), 'sb_publishable_x');
      return new Response(JSON.stringify(status === 200 ? { id: 'user-123' } : { msg: 'bad jwt' }), { status });
    }) as typeof fetch;

  test('sem token: 401', async () => {
    const res = await handleTriage(post({ description: 'A pia está vazando' }), deps({ auth: 'supabase', env }));
    assert.equal(res.status, 401);
  });

  test('token recusado pelo Supabase: 401', async () => {
    const res = await handleTriage(
      post({ description: 'A pia está vazando' }, { Authorization: 'Bearer abc' }),
      deps({ auth: 'supabase', env, fetchImpl: authFetch(401) }),
    );
    assert.equal(res.status, 401);
  });

  test('usuário logado: segue para a triagem', async () => {
    const res = await handleTriage(
      post({ description: 'A pia está vazando' }, { Authorization: 'Bearer abc' }),
      deps({ auth: 'supabase', env, fetchImpl: authFetch(200), models: [scriptedModel('fake:a', happyPath())] }),
    );
    assert.equal(res.status, 200);
    assert.equal((await res.json()).meta.source, 'ia');
  });
});
