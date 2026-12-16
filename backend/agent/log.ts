import type { Logger, Usage } from './types.ts';

/**
 * Log estruturado: uma linha JSON por evento, com o id do pedido (trace).
 * Para acompanhar uma execução inteira, filtre pelo trace.
 * Nunca registre chaves de API nem o endereço do cliente.
 */
export function createLogger(trace: string, sink: (line: string) => void = console.log): Logger {
  return (event, data = {}) => sink(JSON.stringify({ ts: new Date().toISOString(), trace, event, ...data }));
}

/** Consumo da execução inteira, para a linha final do log. */
export const usageLog = (u: Usage) => ({ tokens_in: u.tokensIn, tokens_out: u.tokensOut, cost_usd: Number(u.costUsd.toFixed(6)) });

export const newTraceId = () => crypto.randomUUID().slice(0, 8);
