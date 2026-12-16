import { agentConfig } from './config.ts';
import { LlmError } from './models.ts';
import type { AssistantMessage, ChatModel, Logger, Message, ToolSpec } from './types.ts';

/**
 * Roteador de modelos (o "rodízio"): tenta os modelos em ordem. Quando um falha por
 * cota, chave ou instabilidade, ele fica em pausa por um tempo e o próximo assume.
 * Cada passo do loop passa por aqui, então a troca acontece no meio da conversa
 * sem perder o histórico.
 */

export class NoModelAvailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NoModelAvailableError';
  }
}

/** Pausas por modelo. Ficam na memória da instância: valem enquanto ela estiver quente. */
const cooldownUntil = new Map<string, number>();

export function resetCooldowns() {
  cooldownUntil.clear();
}

export type Router = {
  complete(messages: Message[], tools: ToolSpec[]): Promise<AssistantMessage>;
};

export function createRouter(models: ChatModel[], log: Logger, now: () => number = Date.now): Router {
  return {
    async complete(messages, tools) {
      const failures: string[] = [];
      for (const model of models) {
        const until = cooldownUntil.get(model.id) ?? 0;
        if (until > now()) {
          failures.push(`${model.id}: em pausa`);
          continue;
        }
        const started = now();
        try {
          const reply = await model.complete(messages, tools);
          log('llm_call', {
            model: model.id,
            ms: now() - started,
            tool_calls: reply.tool_calls?.map((c) => c.function.name) ?? [],
            tokens_in: reply._usage?.tokensIn ?? 0,
            tokens_out: reply._usage?.tokensOut ?? 0,
            cost_usd: Number((reply._usage?.costUsd ?? 0).toFixed(6)),
          });
          return reply;
        } catch (err) {
          const e = err instanceof LlmError ? err : new LlmError(String(err), 'unavailable');
          const pause =
            e.kind === 'rate_limit'
              ? (e.retryAfterMs ?? agentConfig.cooldownMs.rateLimit)
              : e.kind === 'auth'
                ? agentConfig.cooldownMs.auth
                : e.kind === 'unavailable'
                  ? agentConfig.cooldownMs.unavailable
                  : 0; // bad_request: costuma ser este pedido, não o modelo
          if (pause > 0) cooldownUntil.set(model.id, now() + pause);
          log('llm_error', { model: model.id, kind: e.kind, status: e.status, pause_ms: pause, ms: now() - started, error: e.message });
          failures.push(`${model.id}: ${e.kind}`);
        }
      }
      throw new NoModelAvailableError(`nenhum modelo respondeu (${failures.join('; ') || 'nenhum configurado'})`);
    },
  };
}
