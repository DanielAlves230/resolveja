import type { Logger } from './types.ts';

/**
 * Log estruturado: uma linha JSON por evento, com o id do pedido (trace).
 * No Supabase, aparece em Edge Functions > triage > Logs e dá para filtrar pelo trace.
 * Nunca registre chaves de API nem o endereço do cliente.
 */
export function createLogger(trace: string, sink: (line: string) => void = console.log): Logger {
  return (event, data = {}) => sink(JSON.stringify({ ts: new Date().toISOString(), trace, event, ...data }));
}

export const newTraceId = () => crypto.randomUUID().slice(0, 8);
