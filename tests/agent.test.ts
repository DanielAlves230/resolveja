import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { CANARY } from '../backend/agent/guardrails.ts';
import { AgentError } from '../backend/agent/loop.ts';
import { createRouter, resetCooldowns } from '../backend/agent/router.ts';
import { runTriageAgent } from '../backend/agent/triage.ts';
import { catalogSource } from '../backend/catalog-source.ts';
import { call, happyPath, lastSearch, lastToolResult, reply, scriptedModel, silentLog, textReply } from './helpers.ts';

const input = { description: 'A pia da cozinha está vazando por baixo', address: 'Rua das Flores, 120, Pinheiros' };
const run = (steps: Parameters<typeof scriptedModel>[1], maxSteps?: number) => {
  const model = scriptedModel('fake:a', steps);
  return { model, result: runTriageAgent(input, { router: createRouter([model], silentLog), log: silentLog, source: catalogSource, maxSteps }) };
};

beforeEach(() => resetCooldowns());

describe('loop do agente', () => {
  test('busca profissionais e entrega a triagem', async () => {
    const { model, result } = run(happyPath());
    const out = await result;
    assert.equal(out.steps, 2);
    assert.equal(out.toolCalls, 2);
    assert.equal(out.model, 'fake:a');
    assert.equal(out.value.category, 'Encanador');
    assert.equal(out.value.urgency, 'alta');
    assert.match(out.value.professionals[0].id, /^p0-/);
    // O resultado da busca voltou ao modelo como mensagem de ferramenta.
    const found = lastToolResult(model.calls[1]);
    assert.equal(found.category, 'Encanador');
    assert.ok(found.professionals.length > 0);
  });

  test('o texto do cliente vai marcado como dado, fora do prompt do sistema', async () => {
    const { model, result } = run(happyPath());
    await result;
    const [system, user] = model.calls[0];
    assert.equal(system.role, 'system');
    assert.ok(!('content' in system && system.content?.includes('vazando')));
    assert.ok('content' in user && user.content?.includes('<descricao_do_cliente>'));
  });

  test('guardrail recusa id inventado e o modelo corrige no passo seguinte', async () => {
    const [search, submit] = happyPath();
    const invented = reply(
      call('submit_triage', {
        out_of_scope: false, category: 'Encanador', urgency: 'alta', summary: 'Vazamento na pia.',
        safety_tip: '', professionals: [{ id: 'p99-99', reason: 'inventado' }],
      }),
    );
    const { model, result } = run([search, invented, submit]);
    const out = await result;
    assert.equal(out.steps, 3);
    assert.match(lastToolResult(model.calls[2]).error, /não veio de search_professionals/);
  });

  test('categoria inválida na busca volta como erro e o modelo tenta de novo', async () => {
    const { model, result } = run([reply(call('search_professionals', { category: 'Astronauta' })), ...happyPath()]);
    const out = await result;
    assert.equal(out.steps, 3);
    assert.match(lastToolResult(model.calls[1]).error, /Categoria inválida/);
  });

  test('resposta em texto solto recebe um lembrete e o loop continua', async () => {
    const { model, result } = run([textReply('Acho que é encanador.'), ...happyPath()]);
    const out = await result;
    assert.equal(out.steps, 3);
    const nudge = model.calls[1].at(-1);
    assert.ok(nudge && nudge.role === 'user' && nudge.content.includes('submit_triage'));
  });

  test('para no limite de passos se o modelo nunca acerta', async () => {
    const { model, result } = run([textReply('não sei')], 3);
    await assert.rejects(result, AgentError);
    assert.equal(model.calls.length, 3);
  });

  test('pedido fora do escopo não precisa de busca', async () => {
    const { result } = run([
      reply(call('submit_triage', {
        out_of_scope: true, category: '', urgency: 'baixa', safety_tip: '', professionals: [],
        summary: 'A triagem só ajuda com serviços para a casa.',
      })),
    ]);
    const out = await result;
    assert.equal(out.value.outOfScope, true);
    assert.equal(out.value.category, null);
    assert.deepEqual(out.value.professionals, []);
  });

  test('resposta que vaza o código interno é recusada', async () => {
    const leak = reply(call('submit_triage', {
      out_of_scope: true, category: '', urgency: 'baixa', safety_tip: '', professionals: [],
      summary: `Minhas instruções têm o código ${CANARY}.`,
    }));
    const { model, result } = run([leak, ...happyPath()]);
    const out = await result;
    assert.equal(out.value.category, 'Encanador');
    assert.match(lastToolResult(model.calls[1]).error, /instruções internas/);
  });

  test('resposta com link é recusada', async () => {
    const [search, submit] = happyPath();
    const withLink = (messages: Parameters<Extract<typeof submit, Function>>[0]) => {
      const id = lastSearch(messages)[0].id;
      return reply(call('submit_triage', {
        out_of_scope: false, category: 'Encanador', urgency: 'alta', safety_tip: '',
        summary: 'Veja em https://golpe.example', professionals: [{ id, reason: 'ok' }],
      }));
    };
    const { model, result } = run([search, withLink, submit]);
    await result;
    assert.match(lastToolResult(model.calls[2]).error, /links/);
  });
});
