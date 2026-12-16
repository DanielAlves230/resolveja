/**
 * Regras do pedido, dos dois lados: quem contrata e quem faz o serviço.
 * Só funções puras, sem React nem armazenamento, para testar no Node (tests/orders.test.ts).
 *
 * Caminho de um pedido atendido por alguém com conta no app:
 *   enviado ──aceitar──▶ aceito ──▶ a caminho ──▶ em andamento ──concluir (com nota)──▶ concluído
 *      ▲                    │            │
 *      └──── recusar ou desistir ────────┘   (volta aberto para os outros da categoria)
 *
 * Os profissionais de exemplo não têm dono: o pedido deles anda pelo botão de demonstração.
 */

export type Order = {
  id: string;
  userId: string;
  /** Primeiro nome de quem pediu, para o profissional saber quem vai atender. */
  clientName?: string;
  /** null enquanto o pedido está aberto e ninguém aceitou. */
  proId: string | null;
  /** Guardado junto para o histórico continuar legível se o perfil for apagado. */
  proName: string | null;
  category: string;
  description: string;
  address: string;
  /** Ex.: "Amanhã, 14 de dez, às 10:00". */
  when: string;
  /** null até alguém aceitar um pedido aberto. */
  price: number | null;
  /** Quantas etapas do acompanhamento já aconteceram (1 a 4). */
  step: number;
  createdAt: number;
  reviewId?: string;

  /** Conta do profissional escolhido (ou que aceitou). Vazio nos perfis de exemplo. */
  workerId?: string;
  acceptedAt?: number;
  completedAt?: number;
  /** O que o profissional escreveu ao concluir. O cliente vê. */
  deliveryNote?: string;
  /** Quem recusou ou desistiu não vê o pedido de novo. */
  declinedBy?: string[];
};

/** O perfil que o profissional usa para aceitar. */
export type Worker = { userId: string; proId: string; proName: string; price: number };

export const ON_THE_WAY = 2;
export const IN_PROGRESS = 3;
export const DONE = 4;
export const MIN_NOTE = 10;

/** Erro com mensagem pronta para mostrar na tela. */
export class OrderError extends Error {}

export const isDone = (o: Order) => o.step >= DONE;

/** Atendido por alguém com conta no app (e não por um perfil de exemplo). */
export const hasRealWorker = (o: Order) => o.proId === null || !!o.workerId;

/** Enviado, mas ninguém aceitou ainda. */
export const isWaiting = (o: Order) => hasRealWorker(o) && !o.acceptedAt;

/* ---------- O que cada profissional vê ---------- */

/** Pedidos que o profissional pode aceitar: primeiro os feitos direto para ele, depois os abertos. */
export function requestsFor(orders: Order[], userId: string, categories: string[]): Order[] {
  const direct = (o: Order) => o.workerId === userId;
  return orders
    .filter((o) => isWaiting(o) && o.userId !== userId)
    .filter((o) => direct(o) || (!o.workerId && categories.includes(o.category) && !o.declinedBy?.includes(userId)))
    .sort((a, b) => Number(direct(b)) - Number(direct(a)) || b.createdAt - a.createdAt);
}

/** Pedidos que o profissional aceitou: em andamento primeiro, depois os concluídos. */
export function jobsOf(orders: Order[], userId: string): Order[] {
  return orders
    .filter((o) => o.workerId === userId && !!o.acceptedAt)
    .sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || (b.completedAt ?? b.acceptedAt!) - (a.completedAt ?? a.acceptedAt!));
}

/**
 * Só o bairro. O endereço completo aparece depois que o profissional aceita, para
 * um pedido aberto não mostrar a casa do cliente a todo mundo da categoria.
 */
export function areaOf(address: string): string {
  const last = address.split(',').pop()?.trim() ?? '';
  return address.includes(',') && last && !/\d/.test(last) ? last : '';
}

/* ---------- Mudanças ---------- */

export function accept(order: Order, worker: Worker, now: number): Order {
  if (order.userId === worker.userId) throw new OrderError('Você não pode aceitar o próprio pedido.');
  if (!isWaiting(order) || (order.workerId && order.workerId !== worker.userId)) {
    throw new OrderError('Outro profissional já aceitou este pedido.');
  }
  // Pedido direto mantém o perfil que o cliente escolheu.
  const chosen = order.workerId ? {} : { proId: worker.proId, proName: worker.proName, price: worker.price };
  return { ...order, ...chosen, workerId: worker.userId, acceptedAt: now };
}

/** Recusar (antes de aceitar) ou desistir (antes de começar): o pedido volta aberto para os outros. */
export function release(order: Order, userId: string): Order {
  if (isWaiting(order) && !order.workerId) {
    // Pedido aberto: só sai da lista de quem recusou.
    return { ...order, declinedBy: [...(order.declinedBy ?? []), userId] };
  }
  mustOwn(order, userId);
  if (order.step >= IN_PROGRESS) throw new OrderError('O serviço já começou. Conclua o pedido quando terminar.');
  return {
    ...order,
    proId: null,
    proName: null,
    price: null,
    step: 1,
    workerId: undefined,
    acceptedAt: undefined,
    declinedBy: [...(order.declinedBy ?? []), userId],
  };
}

/** Avança para "a caminho" ou "em andamento". Para concluir, use complete(). */
export function advance(order: Order, userId: string): Order {
  mustOwn(order, userId);
  if (!order.acceptedAt) throw new OrderError('Aceite o pedido primeiro.');
  if (order.step >= IN_PROGRESS) throw new OrderError('Conte o que foi feito para concluir o serviço.');
  return { ...order, step: order.step + 1 };
}

export function complete(order: Order, userId: string, note: string, now: number): Order {
  mustOwn(order, userId);
  if (order.step !== IN_PROGRESS) throw new OrderError('Só dá para concluir um serviço em andamento.');
  const deliveryNote = note.trim();
  if (deliveryNote.length < MIN_NOTE) throw new OrderError(`Conte o que foi feito em pelo menos ${MIN_NOTE} caracteres.`);
  return { ...order, step: DONE, completedAt: now, deliveryNote };
}

/** O cliente só cancela enquanto ninguém aceitou. */
export function assertCanCancel(order: Order, userId: string): void {
  if (order.userId !== userId) throw new OrderError('Este pedido é de outra conta.');
  if (!isWaiting(order)) throw new OrderError('O profissional já aceitou, então o pedido não pode mais ser cancelado por aqui.');
}

function mustOwn(order: Order, userId: string): void {
  if (order.workerId !== userId) throw new OrderError('Este pedido não está com você.');
}
