import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { conversationsOf, MAX_CONVERSATIONS, titleFrom, upsert, upToLastQuestion, type ChatMessage, type Conversation } from '../frontend/src/conversations.ts';

const msg = (role: ChatMessage['role'], content: string): ChatMessage => ({ id: content, role, content });
const conv = (id: string, updatedAt: number, userId = 'ana') => ({ id, userId, updatedAt, messages: [msg('user', `pergunta ${id}`)] });

describe('título da conversa', () => {
  test('vem da primeira pergunta, limpo e com maiúscula', () => {
    assert.equal(titleFrom('  minha pia\nestá vazando!! '), 'Minha pia está vazando');
    assert.equal(titleFrom('quanto custa um eletricista?'), 'Quanto custa um eletricista?');
    assert.equal(titleFrom('...'), 'Conversa');
  });

  test('texto longo é cortado numa palavra inteira', () => {
    const t = titleFrom('o chuveiro do banheiro de cima parou de esquentar desde ontem à noite');
    assert.ok(t.length <= 49 && t.endsWith('…'));
    assert.ok('O chuveiro do banheiro de cima parou de esquentar desde'.startsWith(t.slice(0, -1)));
  });
});

describe('conversas salvas', () => {
  test('atualiza a que já existe e mantém o título', () => {
    let all: Conversation[] = upsert([], conv('a', 1));
    all = upsert(all, { ...conv('a', 2), messages: [msg('user', 'outra coisa'), msg('assistant', 'ok')] });
    assert.equal(all.length, 1);
    assert.deepEqual([all[0].title, all[0].messages.length, all[0].updatedAt], ['Pergunta a', 2, 2]);
  });

  test('cada conta vê só as próprias, da mais recente para a mais antiga', () => {
    const all = [conv('a', 1), conv('b', 3), conv('x', 2, 'beto')].reduce<Conversation[]>(upsert, []);
    assert.deepEqual(conversationsOf(all, 'ana').map((c) => c.id), ['b', 'a']);
  });

  test('o limite descarta as mais antigas, sem mexer nas de outra conta', () => {
    let all = upsert([], conv('x', 0, 'beto'));
    for (let i = 1; i <= MAX_CONVERSATIONS + 3; i++) all = upsert(all, conv(`c${i}`, i));
    assert.equal(conversationsOf(all, 'ana').length, MAX_CONVERSATIONS);
    assert.ok(!all.some((c) => c.id === 'c1'));
    assert.equal(conversationsOf(all, 'beto').length, 1);
  });
});

test('outra resposta parte da última pergunta, sem a resposta antiga', () => {
  const messages = [msg('user', 'p1'), msg('assistant', 'r1'), msg('user', 'p2'), msg('assistant', 'r2')];
  assert.deepEqual(upToLastQuestion(messages).map((m) => m.content), ['p1', 'r1', 'p2']);
  assert.deepEqual(upToLastQuestion([msg('assistant', 'oi')]), []);
});
