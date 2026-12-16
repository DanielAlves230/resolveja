import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { conversationsOf, upsert, type ChatMessage, type Conversation } from './conversations';

const KEY = 'resolveja.local.chats';

async function readAll(): Promise<Conversation[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Conversation[]) : [];
  } catch {
    return [];
  }
}

/** Conversas do assistente salvas neste aparelho, só as da conta que está aberta. */
export function useConversations(userId: string | undefined) {
  const [all, setAll] = useState<Conversation[]>([]);

  useEffect(() => {
    readAll().then(setAll);
  }, []);

  // Lê de novo antes de gravar, para não apagar o que outra aba do navegador salvou.
  const change = useCallback(async (next: (all: Conversation[]) => Conversation[]) => {
    const changed = next(await readAll());
    setAll(changed);
    try {
      await AsyncStorage.setItem(KEY, JSON.stringify(changed));
    } catch {
      // Sem espaço: a conversa segue na tela, só não fica guardada.
    }
  }, []);

  const save = useCallback(
    (id: string, messages: ChatMessage[]) =>
      userId ? change((list) => upsert(list, { id, userId, messages, updatedAt: Date.now() })) : Promise.resolve(),
    [change, userId],
  );
  const remove = useCallback((id: string) => change((list) => list.filter((c) => c.id !== id)), [change]);

  return { conversations: userId ? conversationsOf(all, userId) : [], save, remove };
}
