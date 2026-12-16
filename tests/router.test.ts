import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { FOREIGN_SIGNATURE, LlmError, openAiCompatibleModel, prepareMessages } from '../backend/agent/models.ts';
import { createRouter, NoModelAvailableError, resetCooldowns } from '../backend/agent/router.ts';
import type { Message } from '../backend/agent/types.ts';
import { rateLimited, scriptedModel, silentLog, textReply } from './helpers.ts';

const conversation: Message[] = [{ role: 'user', content: 'oi' }];

beforeEach(() => resetCooldowns());

describe('roteador de modelos (rodízio)', () => {
  test('cota esgotada: passa para o próximo e deixa o primeiro em pausa', async () => {
    let clock = 0;
    const a = scriptedModel('gemini:a', [rateLimited(30_000), textReply('de volta')]);
    const b = scriptedModel('groq:b', [textReply('b responde')]);
    const router = createRouter([a, b], silentLog, () => clock);

    assert.equal((await router.complete(conversation, [])).content, 'b responde');
    assert.equal(a.calls.length, 1);

    // Ainda em pausa: nem tenta o primeiro.
    await router.complete(conversation, []);
    assert.equal(a.calls.length, 1);
    assert.equal(b.calls.length, 2);

    // Passou o tempo pedido pelo provedor: o primeiro volta ao rodízio.
    clock = 31_000;
    assert.equal((await router.complete(conversation, [])).content, 'de volta');
  });

  test('erro de pedido (400) não pausa o modelo', async () => {
    const a = scriptedModel('gemini:a', [new LlmError('HTTP 400', 'bad_request', 400), textReply('ok')]);
    const b = scriptedModel('groq:b', [textReply('b')]);
    const router = createRouter([a, b], silentLog);
    await router.complete(conversation, []);
    assert.equal((await router.complete(conversation, [])).content, 'ok');
  });

  test('JSON de ferramenta malformado: tenta o mesmo modelo mais uma vez, depois passa adiante', async () => {
    const broken = () => new LlmError('HTTP 400 tool_use_failed', 'bad_output', 400);
    const lucky = scriptedModel('groq:a', [broken(), textReply('agora foi')]);
    const b = scriptedModel('groq:b', [textReply('b')]);
    assert.equal((await createRouter([lucky, b], silentLog).complete(conversation, [])).content, 'agora foi');
    assert.equal(b.calls.length, 0);
    // A segunda tentativa explica o erro, sem sujar o histórico da conversa.
    const note = lucky.calls[1].at(-1);
    assert.ok(note?.role === 'user' && /JSON inválido/.test(note.content));
    assert.equal(conversation.length, 1);

    const stuck = scriptedModel('groq:c', [broken()]);
    assert.equal((await createRouter([stuck, b], silentLog).complete(conversation, [])).content, 'b');
    assert.equal(stuck.calls.length, 2);
  });

  test('só o erro tool_use_failed do provedor conta como saída malformada', async () => {
    const spec = { id: 'groq:x', provider: 'groq' as const, model: 'x', baseUrl: 'http://x', apiKey: 'k' };
    const kindOf = (body: string) =>
      openAiCompatibleModel(spec, async () => new Response(body, { status: 400 })).complete(conversation, []).catch((e: LlmError) => e.kind);
    assert.equal(await kindOf('{"error":{"code":"tool_use_failed"}}'), 'bad_output');
    assert.equal(await kindOf('{"error":{"code":"context_length_exceeded"}}'), 'bad_request');
  });

  test('todos falham: erro claro para o handler usar o plano B', async () => {
    const a = scriptedModel('gemini:a', [rateLimited()]);
    const b = scriptedModel('groq:b', [new LlmError('HTTP 503', 'unavailable', 503)]);
    await assert.rejects(createRouter([a, b], silentLog).complete(conversation, []), NoModelAvailableError);
  });

  test('registra no log cada chamada e cada falha', async () => {
    const events: string[] = [];
    const a = scriptedModel('gemini:a', [rateLimited()]);
    const b = scriptedModel('groq:b', [textReply('ok')]);
    await createRouter([a, b], (event) => events.push(event)).complete(conversation, []);
    assert.deepEqual(events, ['llm_error', 'llm_call']);
  });
});

describe('histórico entre provedores', () => {
  const history: Message[] = [
    {
      role: 'assistant',
      content: null,
      _model: 'gemini:x',
      tool_calls: [
        { id: '1', type: 'function', function: { name: 'f', arguments: '{}' }, extra_content: { google: { thought_signature: 'sig' } } },
      ],
    },
  ];

  test('Groq recebe só os campos padrão', () => {
    const [msg] = prepareMessages(history, 'groq') as any[];
    assert.equal(msg._model, undefined);
    assert.deepEqual(Object.keys(msg.tool_calls[0]).sort(), ['function', 'id', 'type']);
  });

  test('Gemini recebe de volta a própria assinatura', () => {
    const [msg] = prepareMessages(history, 'gemini') as any[];
    assert.equal(msg.tool_calls[0].extra_content.google.thought_signature, 'sig');
  });

  test('Gemini recebe a assinatura neutra quando o passo veio de outro provedor', () => {
    const fromGroq: Message[] = [{ ...history[0], _model: 'groq:y' } as Message];
    const [msg] = prepareMessages(fromGroq, 'gemini') as any[];
    assert.equal(msg.tool_calls[0].extra_content.google.thought_signature, FOREIGN_SIGNATURE);
  });
});
