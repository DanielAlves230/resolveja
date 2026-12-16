import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * "Instalar no computador": o Chrome e o Edge avisam (beforeinstallprompt) quando o
 * site pode virar um app com janela e ícone próprios. O aviso chega antes de a tela
 * montar, por isso fica guardado aqui, fora do React.
 */
type InstallPrompt = Event & { prompt: () => Promise<unknown> };

let waiting: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const set = (next: InstallPrompt | null) => {
  waiting = next;
  listeners.forEach((l) => l());
};

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    set(e as InstallPrompt);
  });
  window.addEventListener('appinstalled', () => set(null));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** A função que abre o pedido de instalação, ou null se o navegador não oferece (ou já está instalado). */
export function useInstall(): (() => void) | null {
  const prompt = useSyncExternalStore(subscribe, () => waiting, () => null);
  if (!prompt) return null;
  return () => {
    set(null); // o navegador só deixa usar cada aviso uma vez
    prompt.prompt();
  };
}
