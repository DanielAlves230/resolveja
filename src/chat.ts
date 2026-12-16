import { ApiError, backendAvailable, callBackend } from './api';
import type { ChatCard, ChatMessage } from './conversations';

/** Cliente do chat do assistente (backend em supabase/functions/chat). */

export type ChatResponse = {
  reply: string;
  cards: ChatCard[];
  meta: { source: 'ia' | 'regras'; model: string | null; steps: number; ms: number; trace: string };
};

export const chatAvailable = backendAvailable;

/** Quantas mensagens anteriores vão junto (o backend aceita até 12). */
const HISTORY = 12;

function parse(data: unknown): ChatResponse {
  const d = data as ChatResponse | null;
  if (typeof d?.reply !== 'string' || !Array.isArray(d.cards) || !d.meta) {
    throw new ApiError('A resposta do assistente veio incompleta. Tente de novo.');
  }
  return d;
}

type SendOptions = {
  /** Botão "Parar". */
  signal?: AbortSignal;
  /** A resposta que o cliente quer trocar: vai junto para a IA não repetir o mesmo texto. */
  previousReply?: string;
};

export function sendChat(conversation: ChatMessage[], { signal, previousReply }: SendOptions = {}): Promise<ChatResponse> {
  const messages = conversation.slice(-HISTORY).map(({ role, content }) => ({ role, content }));
  return callBackend('chat', { messages, ...(previousReply ? { previousReply } : {}) }, parse, signal);
}
