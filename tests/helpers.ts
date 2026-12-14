import { LlmError } from '../supabase/functions/_shared/agent/models.ts';
import type { AssistantMessage, ChatModel, Message, ToolCall } from '../supabase/functions/_shared/agent/types.ts';

let nextId = 0;

/** Uma chamada de ferramenta como o modelo faria. */
export function call(name: string, args: Record<string, unknown>): ToolCall {
  return { id: `call_${++nextId}`, type: 'function', function: { name, arguments: JSON.stringify(args) } };
}

export function reply(...toolCalls: ToolCall[]): AssistantMessage {
  return { role: 'assistant', content: null, tool_calls: toolCalls };
}

export function textReply(content: string): AssistantMessage {
  return { role: 'assistant', content };
}

type Step = AssistantMessage | Error | ((messages: Message[]) => AssistantMessage);

/**
 * Modelo falso com respostas roteirizadas, passo a passo. Guarda o que recebeu
 * em cada chamada para o teste conferir. Depois do roteiro, repete o último passo.
 */
export function scriptedModel(id: string, steps: Step[]): ChatModel & { calls: Message[][] } {
  const calls: Message[][] = [];
  return {
    id,
    calls,
    async complete(messages) {
      calls.push(structuredClone(messages));
      const step = steps[Math.min(calls.length - 1, steps.length - 1)];
      if (step instanceof Error) throw step;
      const out = typeof step === 'function' ? step(messages) : step;
      return { ...structuredClone(out), _model: id };
    },
  };
}

export const rateLimited = (retryAfterMs?: number) => new LlmError('HTTP 429', 'rate_limit', 429, retryAfterMs);

/** O resultado da última ferramenta, já como objeto. */
export function lastToolResult(messages: Message[]): any {
  const tool = [...messages].reverse().find((m) => m.role === 'tool');
  return tool && 'content' in tool ? JSON.parse(tool.content) : undefined;
}

/** Os profissionais da busca mais recente (pula erros de ferramenta que vieram depois). */
export function lastSearch(messages: Message[]): { id: string }[] {
  for (const m of [...messages].reverse()) {
    if (m.role !== 'tool') continue;
    const parsed = JSON.parse(m.content);
    if (Array.isArray(parsed.professionals)) return parsed.professionals;
  }
  throw new Error('nenhuma busca no histórico');
}

/** Roteiro de um modelo que faz tudo certo: busca e entrega a triagem com o primeiro resultado. */
export function happyPath(category = 'Encanador', urgency = 'alta'): Step[] {
  return [
    reply(call('search_professionals', { category, specialty: 'Vazamentos' })),
    (messages) => {
      const found = lastSearch(messages);
      return reply(
        call('submit_triage', {
          out_of_scope: false,
          category,
          urgency,
          summary: 'A pia da cozinha está vazando por baixo desde ontem.',
          safety_tip: 'Feche o registro até o profissional chegar.',
          professionals: [{ id: found[0].id, reason: 'Especialista em vazamentos' }],
        }),
      );
    },
  ];
}

export const silentLog = () => {};
