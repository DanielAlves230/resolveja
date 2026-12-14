import { supabase } from './supabase';

/**
 * Chamadas ao backend (supabase/functions): triage e chat.
 * - Com EXPO_PUBLIC_API_URL: chama esse endereço (servidor local, `npm run api`).
 * - Senão, com o Supabase configurado: chama a Edge Function com o login do usuário.
 * - Sem nenhum dos dois: os recursos de IA ficam escondidos.
 */

const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
const TIMEOUT_MS = 45_000;

export const backendAvailable = !!API_URL || !!supabase;

/** Erro com mensagem pronta para mostrar ao cliente. */
export class ApiError extends Error {}

const statusMessage = (status: number) =>
  status === 401
    ? 'Sua sessão expirou. Entre de novo.'
    : status === 429
      ? 'Muitos pedidos seguidos. Espere um minuto e tente de novo.'
      : 'Não foi possível responder agora. Tente de novo em instantes.';

export async function callBackend<T>(fn: 'triage' | 'chat', body: Record<string, unknown>, parse: (data: unknown) => T): Promise<T> {
  try {
    if (API_URL) {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API_URL}/${fn}`, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new ApiError(data?.error ?? statusMessage(res.status));
      return parse(data);
    }

    if (!supabase) throw new ApiError('Os recursos de IA não estão ativados neste aparelho.');
    const { data, error } = await supabase.functions.invoke(fn, { body });
    if (error) {
      // Em erro HTTP, o corpo com a mensagem vem em error.context (um Response).
      const ctx = (error as { context?: unknown }).context;
      if (ctx instanceof Response) {
        const payload = await ctx.json().catch(() => null);
        throw new ApiError(payload?.error ?? statusMessage(ctx.status));
      }
      throw new ApiError('Sem conexão com o servidor. Verifique sua internet.');
    }
    return parse(data);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    throw new ApiError(timedOut ? 'Demorou demais para responder. Tente de novo.' : 'Sem conexão com o servidor. Verifique sua internet.');
  }
}
