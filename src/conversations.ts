/**
 * Conversas do assistente guardadas no aparelho. Aqui ficam só as regras, em
 * funções puras (tests/conversations.test.ts); quem grava é src/useConversations.ts.
 */

export type ChatCard = { id: string; reason: string };

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  cards?: ChatCard[];
  /** 'regras' quando a resposta veio do plano B, sem IA. */
  source?: 'ia' | 'regras';
};

export type Conversation = {
  id: string;
  userId: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
};

/** As mais antigas saem quando passa disso, para o armazenamento não crescer sem fim. */
export const MAX_CONVERSATIONS = 20;
const MAX_TITLE = 48;

/** Título a partir da primeira mensagem, sem gastar uma chamada de IA para isso. */
export function titleFrom(firstMessage: string): string {
  const clean = firstMessage.replace(/\s+/g, ' ').replace(/^[\s.,:;!?"']+|[\s.,:;!"']+$/g, '');
  if (!clean) return 'Conversa';
  const cased = clean[0].toUpperCase() + clean.slice(1);
  if (cased.length <= MAX_TITLE) return cased;
  const cut = cased.slice(0, MAX_TITLE);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : MAX_TITLE)}…`;
}

/** Conversas da pessoa, da mais recente para a mais antiga. */
export function conversationsOf(all: Conversation[], userId: string): Conversation[] {
  return all.filter((c) => c.userId === userId).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Grava a conversa (nova ou já existente) e descarta as que passam do limite da pessoa. */
export function upsert(all: Conversation[], conversation: Omit<Conversation, 'title'>): Conversation[] {
  const title =
    all.find((c) => c.id === conversation.id)?.title ??
    titleFrom(conversation.messages.find((m) => m.role === 'user')?.content ?? '');
  const others = all.filter((c) => c.id !== conversation.id);
  const mine = conversationsOf([...others, { ...conversation, title }], conversation.userId).slice(0, MAX_CONVERSATIONS);
  return [...mine, ...others.filter((c) => c.userId !== conversation.userId)];
}

/** Até a última pergunta do cliente. É o que vai para a IA ao tentar de novo ou pedir outra resposta. */
export function upToLastQuestion(messages: ChatMessage[]): ChatMessage[] {
  const last = messages.findLastIndex((m) => m.role === 'user');
  return messages.slice(0, last + 1);
}
