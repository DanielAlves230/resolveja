import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { accept, advance, areaOf, assertCanCancel, complete, DONE, isWaiting, jobsOf, OrderError, release, requestsFor, type Order, type Worker } from '../frontend/src/orders.ts';

const ana: Worker = { userId: 'ana', proId: 'pro-ana', proName: 'Ana Lima', price: 110 };
const beto: Worker = { userId: 'beto', proId: 'pro-beto', proName: 'Beto Dias', price: 95 };

/** Pedido aberto, feito por um cliente, sem profissional escolhido. */
const open = (extra: Partial<Order> = {}): Order => ({
  id: 'o1', userId: 'cliente', clientName: 'Carla', proId: null, proName: null, category: 'Encanador',
  description: 'A pia está vazando', address: 'Rua das Flores, 120, Pinheiros', when: 'Amanhã, às 10:00',
  price: null, step: 1, createdAt: 1, ...extra,
});
/** Pedido feito direto para a Ana. */
const direct = (extra: Partial<Order> = {}) => open({ id: 'o2', proId: ana.proId, proName: ana.proName, price: ana.price, workerId: ana.userId, ...extra });
/** Pedido para um perfil de exemplo, que não tem conta. */
const sample = () => open({ id: 'o3', proId: 'p0-1', proName: 'João Silva', price: 90 });

describe('quem vê cada pedido', () => {
  test('pedido aberto aparece só para quem faz aquele serviço', () => {
    assert.equal(requestsFor([open()], 'ana', ['Encanador']).length, 1);
    assert.equal(requestsFor([open()], 'ana', ['Pintor']).length, 0);
  });

  test('pedido direto aparece só para o profissional escolhido, antes dos abertos', () => {
    const orders = [open({ createdAt: 9 }), direct()];
    assert.deepEqual(requestsFor(orders, 'ana', ['Encanador']).map((o) => o.id), ['o2', 'o1']);
    assert.deepEqual(requestsFor(orders, 'beto', ['Encanador']).map((o) => o.id), ['o1']);
  });

  test('ninguém recebe o próprio pedido nem pedidos de perfis de exemplo', () => {
    assert.deepEqual(requestsFor([open({ userId: 'ana' }), sample()], 'ana', ['Encanador']), []);
  });

  test('o endereço completo não aparece antes de aceitar', () => {
    assert.equal(areaOf('Rua das Flores, 120, Pinheiros'), 'Pinheiros');
    assert.equal(areaOf('Rua das Flores, 120'), '');
    assert.equal(areaOf('Rua das Flores'), '');
  });
});

describe('aceitar', () => {
  test('pedido aberto fica com quem aceitou, pelo preço do perfil dele', () => {
    const o = accept(open(), beto, 5);
    assert.deepEqual([o.workerId, o.proId, o.proName, o.price, o.acceptedAt], ['beto', 'pro-beto', 'Beto Dias', 95, 5]);
    assert.equal(isWaiting(o), false);
  });

  test('o segundo a aceitar recebe um aviso e não toma o pedido', () => {
    assert.throws(() => accept(accept(open(), ana, 5), beto, 6), /já aceitou/);
    assert.throws(() => accept(direct(), beto, 6), OrderError);
  });

  test('pedido direto mantém o perfil que o cliente escolheu', () => {
    const o = accept(direct(), { ...ana, proId: 'outro-perfil', price: 999 }, 5);
    assert.deepEqual([o.proId, o.price], ['pro-ana', 110]);
  });

  test('não dá para aceitar o próprio pedido', () => {
    assert.throws(() => accept(open({ userId: 'ana' }), ana, 5), /próprio pedido/);
  });
});

describe('recusar e desistir', () => {
  test('pedido direto recusado abre para os outros, mas não volta para quem recusou', () => {
    const o = release(direct(), 'ana');
    assert.deepEqual([o.proId, o.workerId, o.price], [null, undefined, null]);
    assert.equal(requestsFor([o], 'ana', ['Encanador']).length, 0);
    assert.equal(requestsFor([o], 'beto', ['Encanador']).length, 1);
  });

  test('desistir a caminho devolve o pedido ao começo', () => {
    const o = release(advance(accept(open(), ana, 5), 'ana'), 'ana');
    assert.equal(o.step, 1);
    assert.ok(isWaiting(o));
    assert.equal(accept(o, beto, 7).proName, 'Beto Dias');
  });

  test('depois que o serviço começa, não dá mais para desistir', () => {
    const started = advance(advance(accept(open(), ana, 5), 'ana'), 'ana');
    assert.throws(() => release(started, 'ana'), /já começou/);
  });
});

describe('andamento e conclusão', () => {
  const started = () => advance(advance(accept(open(), ana, 5), 'ana'), 'ana');

  test('conclui com a nota do que foi feito', () => {
    const o = complete(started(), 'ana', '  Troquei o sifão da pia.  ', 8);
    assert.deepEqual([o.step, o.deliveryNote, o.completedAt], [DONE, 'Troquei o sifão da pia.', 8]);
  });

  test('não pula etapas, não conclui sem nota', () => {
    assert.throws(() => advance(direct(), 'ana'), /Aceite o pedido/);
    assert.throws(() => complete(accept(open(), ana, 5), 'ana', 'Tudo certo por aqui', 8), /em andamento/);
    assert.throws(() => complete(started(), 'ana', 'ok', 8), /pelo menos/);
    assert.throws(() => advance(started(), 'ana'), /Conte o que foi feito/);
  });

  test('só quem aceitou mexe no pedido', () => {
    assert.throws(() => advance(accept(open(), ana, 5), 'beto'), /não está com você/);
    assert.throws(() => complete(started(), 'beto', 'Troquei o sifão', 8), /não está com você/);
  });

  test('a lista do profissional traz os ativos antes dos concluídos', () => {
    const done = { ...complete(started(), 'ana', 'Troquei o sifão', 50), id: 'feito' };
    const active = { ...accept(open(), ana, 5), id: 'ativo' };
    assert.deepEqual(jobsOf([done, active, direct()], 'ana').map((o) => o.id), ['ativo', 'feito']);
  });
});

describe('cancelar', () => {
  test('o cliente cancela só enquanto ninguém aceitou', () => {
    assert.doesNotThrow(() => assertCanCancel(open(), 'cliente'));
    assert.throws(() => assertCanCancel(open(), 'beto'), /outra conta/);
    assert.throws(() => assertCanCancel(accept(open(), ana, 5), 'cliente'), /já aceitou/);
    assert.throws(() => assertCanCancel(sample(), 'cliente'), OrderError);
  });
});
