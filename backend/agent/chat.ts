import { chatConfig } from './config.ts';
import { leakProblem } from './guardrails.ts';
import { runAgentLoop, type LoopResult } from './loop.ts';
import { chatSystemPrompt, REDO_NOTE } from './prompts/chat.ts';
import type { Router } from './router.ts';
import { humanize } from './style.ts';
import { cleanText } from './text.ts';
import { categoryPricesTool } from './tools/category-prices.ts';
import { searchProfessionalsTool } from './tools/search-professionals.ts';
import { showProfessionalsTool } from './tools/show-professionals.ts';
import type { ProCard, ProfessionalSource, ToolContext } from './tools/types.ts';
import type { Logger, Message } from './types.ts';

/**
 * Chat do assistente: tira dúvidas sobre o app e os serviços e, quando o cliente
 * descreve um problema, busca profissionais e mostra cartões.
 * O backend não guarda a conversa: o app manda as últimas mensagens a cada vez.
 */

export type ChatTurn = { role: 'user' | 'assistant'; content: string };
export type ChatReply = { reply: string; cards: ProCard[] };

/** Limpa o histórico que veio do app: só papéis conhecidos, texto curto, termina com o cliente. */
export function sanitizeHistory(raw: unknown): { ok: true; value: ChatTurn[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) return { ok: false, error: 'Envie "messages" como uma lista.' };
  let turns: ChatTurn[] = raw
    .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string')
    .map((m) => ({ role: m.role, content: cleanText(m.content, chatConfig.maxMessageChars) }))
    .filter((m) => m.content.length > 0)
    .slice(-chatConfig.maxHistory);
  while (turns.length && turns[0].role !== 'user') turns = turns.slice(1);
  if (!turns.length || turns[turns.length - 1].role !== 'user') {
    return { ok: false, error: 'A última mensagem precisa ser do cliente.' };
  }
  return { ok: true, value: turns };
}

export async function runChatAgent(
  history: ChatTurn[],
  deps: { router: Router; log: Logger; source: ProfessionalSource; maxSteps?: number; previousReply?: string },
): Promise<LoopResult<ChatReply>> {
  const ctx: ToolContext = { source: deps.source, seenProIds: new Set() };
  const cards: ProCard[] = [];
  const messages: Message[] = [{ role: 'system', content: chatSystemPrompt }, ...history];
  if (deps.previousReply) {
    // A resposta anterior entra como fala do assistente, nunca no prompt do sistema, porque veio do app.
    messages.push({ role: 'assistant', content: deps.previousReply }, { role: 'user', content: REDO_NOTE });
  }

  return runAgentLoop<ChatReply>({
    messages,
    tools: [searchProfessionalsTool(ctx), categoryPricesTool(ctx), showProfessionalsTool(ctx, cards)],
    router: deps.router,
    log: deps.log,
    maxSteps: deps.maxSteps ?? chatConfig.maxSteps,
    onText: (text) => {
      if (!text.trim()) return { retry: 'Resposta vazia. Responda ao cliente em texto.' };
      const problem = leakProblem(text);
      return problem ? { retry: problem } : { final: { reply: humanize(text, chatConfig.maxReplyChars), cards } };
    },
  });
}
