import { ApiError, backendAvailable, callBackend } from './api';

/** Cliente da triagem com IA (backend em supabase/functions/triage). */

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

export const triageAvailable = backendAvailable;

export const urgencyLabel: Record<Urgency, string> = {
  emergencia: 'Emergência',
  alta: 'Urgente',
  media: 'Pode esperar alguns dias',
  baixa: 'Sem pressa',
};

/** Confere o formato antes de mostrar: uma resposta quebrada vira erro, não tela em branco. */
function parse(data: unknown): TriageResponse {
  const d = data as TriageResponse | null;
  if (!d?.triage || typeof d.triage.summary !== 'string' || !Array.isArray(d.triage.professionals) || !d.meta) {
    throw new ApiError('A resposta da triagem veio incompleta. Tente de novo.');
  }
  return d;
}

export function requestTriage(description: string, address: string): Promise<TriageResponse> {
  return callBackend('triage', { description, address }, parse);
}
