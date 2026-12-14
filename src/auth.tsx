import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from './supabase';

/**
 * Autenticação do app.
 * - Com EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY definidas: contas reais no Supabase Auth.
 * - Sem elas: modo local de demonstração (contas só no aparelho, senha guardada como hash SHA-256 com salt).
 */

export type User = { id: string; name: string; email: string };
export type SignUpResult = { needsConfirmation: boolean };

export class AuthError extends Error {}

export const authMode: 'supabase' | 'local' = supabase ? 'supabase' : 'local';

export const validate = {
  email: (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim()),
  password: (p: string) => p.length >= 6,
};

function checkSignUp(name: string, email: string, password: string) {
  if (name.trim().length < 2) throw new AuthError('Informe seu nome.');
  if (!validate.email(email)) throw new AuthError('Informe um e-mail válido.');
  if (!validate.password(password)) throw new AuthError('A senha precisa ter pelo menos 6 caracteres.');
}

interface Backend {
  restore(): Promise<User | null>;
  /** Avisa quando a sessão muda por fora (ex.: token expirado). Retorna função para cancelar. */
  subscribe(cb: (u: User | null) => void): () => void;
  signUp(name: string, email: string, password: string): Promise<{ user: User | null; needsConfirmation: boolean }>;
  signIn(email: string, password: string): Promise<User>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
}

// ---------- Supabase ----------

const fromSupabase = (u: SupabaseUser): User => ({
  id: u.id,
  email: u.email ?? '',
  name: (u.user_metadata?.name as string | undefined) ?? (u.email ?? '').split('@')[0],
});

function translate(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (m.includes('already registered') || m.includes('already exists')) return 'Já existe uma conta com esse e-mail.';
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.';
  if (m.includes('password should be')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
  if (m.includes('network') || m.includes('fetch')) return 'Sem conexão com o servidor. Verifique sua internet.';
  return 'Não foi possível concluir. Tente novamente.';
}

const supabaseBackend = (): Backend => {
  const sb = supabase!;
  return {
    async restore() {
      const { data } = await sb.auth.getSession();
      return data.session ? fromSupabase(data.session.user) : null;
    },
    subscribe(cb) {
      const { data } = sb.auth.onAuthStateChange((_event, session) => cb(session ? fromSupabase(session.user) : null));
      return () => data.subscription.unsubscribe();
    },
    async signUp(name, email, password) {
      checkSignUp(name, email, password);
      const { data, error } = await sb.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: { data: { name: name.trim() } },
      });
      if (error) throw new AuthError(translate(error.message));
      // Com "Confirm email" ligado no Supabase, não vem sessão até o usuário confirmar.
      // Se o e-mail já existe, o Supabase devolve um usuário sem identidades.
      if (data.user && data.user.identities?.length === 0) throw new AuthError('Já existe uma conta com esse e-mail.');
      return { user: data.session ? fromSupabase(data.session.user) : null, needsConfirmation: !data.session };
    },
    async signIn(email, password) {
      if (!validate.email(email) || !password) throw new AuthError('Informe e-mail e senha.');
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) throw new AuthError(translate(error.message));
      return fromSupabase(data.user);
    },
    async signOut() {
      await sb.auth.signOut();
    },
    async resetPassword(email) {
      if (!validate.email(email)) throw new AuthError('Informe um e-mail válido.');
      const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase());
      if (error) throw new AuthError(translate(error.message));
    },
  };
};

// ---------- Local (demonstração) ----------

type StoredUser = User & { salt: string; hash: string };
const USERS_KEY = 'resolveja.users';
const SESSION_KEY = 'resolveja.session';

const hashPassword = (salt: string, password: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`);

async function readUsers(): Promise<StoredUser[]> {
  try {
    const raw = await AsyncStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as StoredUser[]) : [];
  } catch {
    return [];
  }
}

const publicUser = (u: StoredUser): User => ({ id: u.id, name: u.name, email: u.email });

const localBackend = (): Backend => ({
  async restore() {
    const id = await AsyncStorage.getItem(SESSION_KEY);
    const found = id ? (await readUsers()).find((u) => u.id === id) : undefined;
    return found ? publicUser(found) : null;
  },
  subscribe() {
    return () => {};
  },
  async signUp(name, email, password) {
    checkSignUp(name, email, password);
    const cleanEmail = email.trim().toLowerCase();
    const users = await readUsers();
    if (users.some((u) => u.email === cleanEmail)) throw new AuthError('Já existe uma conta com esse e-mail.');
    const salt = Crypto.randomUUID();
    const user: StoredUser = { id: Crypto.randomUUID(), name: name.trim(), email: cleanEmail, salt, hash: await hashPassword(salt, password) };
    await AsyncStorage.setItem(USERS_KEY, JSON.stringify([...users, user]));
    await AsyncStorage.setItem(SESSION_KEY, user.id);
    return { user: publicUser(user), needsConfirmation: false };
  },
  async signIn(email, password) {
    const cleanEmail = email.trim().toLowerCase();
    if (!validate.email(cleanEmail) || !password) throw new AuthError('Informe e-mail e senha.');
    const found = (await readUsers()).find((u) => u.email === cleanEmail);
    // Mesma mensagem para e-mail inexistente e senha errada.
    if (!found || (await hashPassword(found.salt, password)) !== found.hash) throw new AuthError('E-mail ou senha incorretos.');
    await AsyncStorage.setItem(SESSION_KEY, found.id);
    return publicUser(found);
  },
  async signOut() {
    await AsyncStorage.removeItem(SESSION_KEY);
  },
  async resetPassword() {
    throw new AuthError('Recuperação de senha só funciona com o Supabase configurado.');
  },
});

const backend: Backend = supabase ? supabaseBackend() : localBackend();

// ---------- Contexto React ----------

type AuthState = {
  user: User | null;
  loading: boolean;
  mode: typeof authMode;
  signUp: (name: string, email: string, password: string) => Promise<SignUpResult>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    backend
      .restore()
      .then((u) => alive && setUser(u))
      .catch(() => alive && setUser(null))
      .finally(() => alive && setLoading(false));
    const unsubscribe = backend.subscribe((u) => alive && setUser(u));
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      mode: authMode,
      signUp: async (name, email, password) => {
        const r = await backend.signUp(name, email, password);
        if (r.user) setUser(r.user);
        return { needsConfirmation: r.needsConfirmation };
      },
      signIn: async (email, password) => setUser(await backend.signIn(email, password)),
      signOut: async () => {
        await backend.signOut();
        setUser(null);
      },
      resetPassword: (email) => backend.resetPassword(email),
    }),
    [user, loading],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth fora do AuthProvider');
  return v;
}
