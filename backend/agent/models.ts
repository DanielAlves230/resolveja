import { agentConfig, pricesPerMillion, type ModelSpec, type Provider } from './config.ts';
import type { AssistantMessage, ChatModel, Message, ToolCall, ToolSpec } from './types.ts';

/** Por que uma chamada ao modelo falhou. O roteador decide o que fazer com cada tipo. */
export type LlmErrorKind = 'rate_limit' | 'auth' | 'unavailable' | 'bad_output' | 'bad_request';

export class LlmError extends Error {
  kind: LlmErrorKind;
  status?: number;
  retryAfterMs?: number;
  constructor(message: string, kind: LlmErrorKind, status?: number, retryAfterMs?: number) {
    super(message);
    this.name = 'LlmError';
    this.kind = kind;
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

/**
 * O Gemini 3+ assina cada chamada de ferramenta e exige a assinatura de volta.
 * Quando o histórico veio de outro modelo (o roteador trocou de provedor),
 * a documentação manda usar este valor para pular a validação.
 */
export const FOREIGN_SIGNATURE = 'skip_thought_signature_validator';

/** Ajusta o histórico ao provedor: tira campos internos e o que ele não aceita. */
export function prepareMessages(messages: Message[], provider: Provider): unknown[] {
  return messages.map((m) => {
    if (m.role !== 'assistant') return m;
    const { _model, _usage, tool_calls, ...rest } = m;
    if (!tool_calls?.length) return rest;
    const fromSameProvider = _model?.startsWith(`${provider}:`) ?? false;
    const calls = tool_calls.map((call, i) => {
      const base = { id: call.id, type: call.type, function: call.function };
      if (provider === 'groq') return base; // o Groq recusa campos desconhecidos
      if (fromSameProvider) return call; // o Gemini recebe de volta a própria assinatura
      // Histórico de outro provedor: a assinatura vai só na primeira chamada do passo.
      return i === 0 ? { ...base, extra_content: { google: { thought_signature: FOREIGN_SIGNATURE } } } : base;
    });
    return { ...rest, tool_calls: calls };
  });
}

function retryAfterMs(res: Response): number | undefined {
  const header = res.headers.get('retry-after');
  if (!header) return undefined;
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined;
}

function classify(status: number, body: string): LlmErrorKind {
  // O modelo escreveu a chamada da ferramenta com JSON quebrado. O pedido estava certo: vale tentar de novo.
  if (status === 400 && body.includes('tool_use_failed')) return 'bad_output';
  if (status === 429) return 'rate_limit';
  if (status === 401 || status === 403) return 'auth';
  if (status >= 500) return 'unavailable';
  return 'bad_request';
}

function usageOf(modelId: string, usage: { prompt_tokens?: number; completion_tokens?: number } | undefined) {
  const tokensIn = usage?.prompt_tokens ?? 0;
  const tokensOut = usage?.completion_tokens ?? 0;
  const price = pricesPerMillion[modelId] ?? { in: 0, out: 0 };
  return { tokensIn, tokensOut, costUsd: (tokensIn * price.in + tokensOut * price.out) / 1_000_000 };
}

/** Cliente para qualquer API no formato Chat Completions (Gemini e Groq usam o mesmo). */
export function openAiCompatibleModel(spec: ModelSpec, fetchImpl: typeof fetch = fetch): ChatModel {
  return {
    id: spec.id,
    async complete(messages: Message[], tools: ToolSpec[]): Promise<AssistantMessage> {
      let res: Response;
      try {
        res = await fetchImpl(`${spec.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spec.apiKey}` },
          body: JSON.stringify({
            model: spec.model,
            messages: prepareMessages(messages, spec.provider),
            tools,
            tool_choice: 'auto',
            temperature: agentConfig.temperature,
          }),
          signal: AbortSignal.timeout(agentConfig.llmTimeoutMs),
        });
      } catch (err) {
        const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        throw new LlmError(timedOut ? 'tempo esgotado' : `falha de rede: ${String(err)}`, 'unavailable');
      }

      if (!res.ok) {
        // O corpo do erro ajuda a depurar, mas pode ser enorme: guarda só o começo.
        const detail = (await res.text().catch(() => '')).slice(0, 300);
        throw new LlmError(`HTTP ${res.status}: ${detail}`, classify(res.status, detail), res.status, retryAfterMs(res));
      }

      const data = await res.json().catch(() => null);
      const msg = data?.choices?.[0]?.message;
      if (!msg || typeof msg !== 'object') throw new LlmError('resposta sem mensagem', 'unavailable', res.status);

      const toolCalls: ToolCall[] | undefined = Array.isArray(msg.tool_calls)
        ? msg.tool_calls
            .filter((c: ToolCall) => c?.function?.name)
            .map((c: ToolCall, i: number) => ({
              ...c,
              id: c.id || `call_${i}`,
              type: 'function' as const,
              function: { name: c.function.name, arguments: c.function.arguments || '{}' },
            }))
        : undefined;

      return {
        role: 'assistant',
        content: typeof msg.content === 'string' ? msg.content : null,
        ...(toolCalls?.length ? { tool_calls: toolCalls } : {}),
        _model: spec.id,
        _usage: usageOf(spec.id, data.usage),
      };
    },
  };
}
