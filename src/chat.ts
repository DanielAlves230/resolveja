import { ApiError, backendAvailable, callBackend } from './api';

/** Cliente do chat do assistente (backend em supabase/functions/chat). */

export type ChatCard = { id: string; reason: string };

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  cards?: ChatCard[];
  /** 'regras' quando a resposta veio do plano B, sem IA. */
  source?: 'ia' | 'regras';
};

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

export function sendChat(conversation: ChatMessage[]): Promise<ChatResponse> {
  const messages = conversation.slice(-HISTORY).map(({ role, content }) => ({ role, content }));
  return callBackend('chat', { messages }, parse);
}
