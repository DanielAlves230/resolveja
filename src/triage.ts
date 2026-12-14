import { supabase } from './supabase';

/**
 * Cliente da triagem com IA (backend em supabase/functions/triage).
 * - Com EXPO_PUBLIC_TRIAGE_URL: chama esse endereço (servidor local, `npm run api`).
 * - Senão, com o Supabase configurado: chama a Edge Function "triage" com o login do usuário.
 * - Sem nenhum dos dois: a triagem fica escondida e a busca por palavras continua funcionando.
 */

export type Urgency = 'emergencia' | 'alta' | 'media' | 'baixa';

export type Triage = {
  outOfScope: boolean;
  category: string | null;
  urgency: Urgency;
  summary: string;
  safetyTip: string | null;
  professionals: { id: string; reason: string }[];
};

export type TriageResponse = {
  triage: Triage;
  meta: { source: 'ia' | 'regras'; model: string | null; steps: number; ms: number; trace: string };
};

export class TriageError extends Error {}

const DEV_URL = process.env.EXPO_PUBLIC_TRIAGE_URL;
const TIMEOUT_MS = 45_000;

export const triageAvailable = !!DEV_URL || !!supabase;

export const urgencyLabel: Record<Urgency, string> = {
  emergencia: 'Emergência',
  alta: 'Urgente',
  media: 'Pode esperar alguns dias',
  baixa: 'Sem pressa',
};

const statusMessage = (status: number) =>
  status === 401
    ? 'Sua sessão expirou. Entre de novo para usar a triagem.'
    : status === 429
      ? 'Muitas análises seguidas. Espere um minuto e tente de novo.'
      : 'Não foi possível analisar agora. Tente de novo em instantes.';

/** Confere o formato antes de mostrar: uma resposta quebrada vira erro, não tela em branco. */
function parse(data: unknown): TriageResponse {
  const d = data as TriageResponse | null;
  if (!d?.triage || typeof d.triage.summary !== 'string' || !Array.isArray(d.triage.professionals) || !d.meta) {
    throw new TriageError('A resposta da triagem veio incompleta. Tente de novo.');
  }
  return d;
}

export async function requestTriage(description: string, address: string): Promise<TriageResponse> {
  const body = { description, address };
  try {
    if (DEV_URL) {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(DEV_URL, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new TriageError(data?.error ?? statusMessage(res.status));
      return parse(data);
    }

    if (!supabase) throw new TriageError('A triagem com IA não está ativada neste aparelho.');
    const { data, error } = await supabase.functions.invoke('triage', { body });
    if (error) {
      // Em erro HTTP, o corpo com a mensagem vem em error.context (um Response).
      const ctx = (error as { context?: unknown }).context;
      if (ctx instanceof Response) {
        const payload = await ctx.json().catch(() => null);
        throw new TriageError(payload?.error ?? statusMessage(ctx.status));
      }
      throw new TriageError('Sem conexão com o servidor. Verifique sua internet.');
    }
    return parse(data);
  } catch (err) {
    if (err instanceof TriageError) throw err;
    const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    throw new TriageError(timedOut ? 'A análise demorou demais. Tente de novo.' : 'Sem conexão com o servidor. Verifique sua internet.');
  }
}
