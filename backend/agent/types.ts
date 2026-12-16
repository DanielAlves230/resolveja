/**
 * Tipos do agente. As mensagens seguem o formato de Chat Completions da OpenAI,
 * que o Gemini e o Groq aceitam: assim o roteador pode trocar de modelo no meio
 * da conversa sem converter o histórico.
 */

export type ToolCall = {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
  /** Campos extras do provedor (ex.: a assinatura de raciocínio do Gemini) voltam como vieram. */
  [extra: string]: unknown;
};

export type AssistantMessage = {
  role: 'assistant';
  content: string | null;
  tool_calls?: ToolCall[];
  /** Qual modelo escreveu esta mensagem. Fica só no histórico interno, não vai para a API. */
  _model?: string;
  _usage?: Usage;
};

/** Consumo de uma chamada (ou da execução inteira). */
export type Usage = { tokensIn: number; tokensOut: number; costUsd: number };
export const ZERO_USAGE: Usage = { tokensIn: 0, tokensOut: 0, costUsd: 0 };
export const addUsage = (a: Usage, b: Usage = ZERO_USAGE): Usage => ({
  tokensIn: a.tokensIn + b.tokensIn,
  tokensOut: a.tokensOut + b.tokensOut,
  costUsd: a.costUsd + b.costUsd,
});

export type Message =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string }
  | AssistantMessage
  | { role: 'tool'; tool_call_id: string; content: string };

export type ToolSpec = {
  type: 'function';
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

/** Um modelo que sabe responder a uma conversa, podendo pedir ferramentas. */
export interface ChatModel {
  /** Ex.: "gemini:gemini-3.5-flash-lite". */
  id: string;
  complete(messages: Message[], tools: ToolSpec[]): Promise<AssistantMessage>;
}

export type Urgency = 'emergencia' | 'alta' | 'media' | 'baixa';

/** A resposta final da triagem, já validada. */
export type Triage = {
  outOfScope: boolean;
  category: string | null;
  urgency: Urgency;
  /** Descrição do problema para o profissional (ou, fora do escopo, a explicação ao cliente). */
  summary: string;
  /** O que fazer enquanto o profissional não chega, quando há risco. */
  safetyTip: string | null;
  professionals: { id: string; reason: string }[];
};

export type Logger = (event: string, data?: Record<string, unknown>) => void;
