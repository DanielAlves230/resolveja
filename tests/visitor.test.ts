import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { beforeEach, describe, test } from 'node:test';
import { handleChat } from '../backend/chat-handler.ts';
import { resetRateLimit, VISITOR_DAILY_LIMIT, withinRateLimit, type HandlerDeps } from '../backend/http.ts';
import vercelHandler from '../backend/vercel.ts';

const deps: HandlerDeps = { env: () => undefined, auth: 'visitante', sink: () => {} };
const ask = (headers: Record<string, string> = {}) =>
  handleChat(
    new Request('https://resolveja.example/api/chat', {
      method: 'POST',
      headers: { host: 'resolveja.example', 'x-real-ip': '10.0.0.1', ...headers },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'a pia está vazando' }] }),
    }),
    deps,
  );

beforeEach(() => resetRateLimit());

describe('site público, sem login no servidor', () => {
  test('o próprio site pode chamar; outro site é recusado', async () => {
    assert.equal((await ask({ origin: 'https://resolveja.example' })).status, 200);
    assert.equal((await ask({ origin: 'https://outro.example' })).status, 403);
    assert.equal((await ask({ origin: 'null' })).status, 403);
  });

  test('cada visitante tem um limite por dia, e um não gasta o do outro', async () => {
    const realNow = Date.now;
    try {
      let status = 0;
      for (let i = 0; i <= VISITOR_DAILY_LIMIT; i++) {
        Date.now = () => realNow() + i * 61_000; // passa do limite por minuto
        status = (await ask()).status;
      }
      assert.equal(status, 429);
      assert.equal((await ask({ 'x-real-ip': '10.0.0.2' })).status, 200);
    } finally {
      Date.now = realNow;
    }
  });

  test('o limite do dia esquece pedidos de ontem', () => {
    const day = 86_400_000;
    assert.equal(withinRateLimit('k', 1, 0, day), true);
    assert.equal(withinRateLimit('k', 1, 1000, day), false);
    assert.equal(withinRateLimit('k', 1, day + 1, day), true);
  });
});

test('a função do Vercel responde às duas rotas e recusa corpo gigante', async () => {
  const server = createServer(vercelHandler).listen(0);
  const base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
  const post = (path: string, body: string) => fetch(base + path, { method: 'POST', body });
  try {
    const triage = await (await post('/triage', JSON.stringify({ description: 'a pia está vazando' }))).json();
    assert.equal(triage.triage.category, 'Encanador');
    const chat = await (await post('/chat', JSON.stringify({ messages: [{ role: 'user', content: 'oi' }] }))).json();
    assert.equal(typeof chat.reply, 'string');
    assert.equal((await post('/chat', 'x'.repeat(200_000))).status, 413);
  } finally {
    server.close();
  }
});
