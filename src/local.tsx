import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { useAuth } from './auth';
import { professionals, Professional } from './data';

/**
 * Dados guardados no próprio aparelho (AsyncStorage; no navegador, localStorage):
 * - perfis de profissional que o usuário cadastrou ("Meu trabalho");
 * - avaliações escritas depois de um serviço;
 * - pedidos feitos e o andamento de cada um.
 * Não há servidor: outra pessoa, em outro aparelho, não vê esses dados.
 */

export type Review = {
  id: string;
  proId: string;
  userId: string;
  author: string;
  rating: number;
  text: string;
  createdAt: number;
};

export type Order = {
  id: string;
  userId: string;
  proId: string;
  /** Guardado junto para o histórico continuar legível se o perfil for apagado. */
  proName: string;
  category: string;
  description: string;
  address: string;
  /** Ex.: "Amanhã, 14 de dez, às 10:00". */
  when: string;
  price: number;
  /** Quantas etapas do acompanhamento já aconteceram (1 a 4). */
  step: number;
  createdAt: number;
  reviewId?: string;
};

export type ProStats = { rating: number | null; reviewCount: number; jobs: number };

const KEYS = {
  pros: 'resolveja.local.pros',
  reviews: 'resolveja.local.reviews',
  orders: 'resolveja.local.orders',
};

async function readList<T>(key: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

type LocalState = {
  ready: boolean;
  allPros: Professional[];
  myWork: Professional[];
  myOrders: Order[];
  proById: (id: string) => Professional | undefined;
  countByCategory: (category: string) => number;
  reviewsFor: (proId: string) => Review[];
  reviewById: (id: string) => Review | undefined;
  orderById: (id: string) => Order | undefined;
  statsFor: (pro: Professional) => ProStats;
  savePro: (pro: Professional) => Promise<void>;
  deletePro: (id: string) => Promise<void>;
  addOrder: (o: Omit<Order, 'id' | 'userId' | 'createdAt' | 'step'>) => Promise<string>;
  advanceOrder: (id: string) => Promise<void>;
  addReview: (orderId: string, r: { rating: number; text: string }) => Promise<void>;
};

const Ctx = createContext<LocalState | null>(null);

export function LocalProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [ready, setReady] = useState(false);
  const [pros, setPros] = useState<Professional[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    Promise.all([readList<Professional>(KEYS.pros), readList<Review>(KEYS.reviews), readList<Order>(KEYS.orders)]).then(
      ([p, r, o]) => {
        setPros(p);
        setReviews(r);
        setOrders(o);
        setReady(true);
      },
    );
  }, []);

  const value = useMemo<LocalState>(() => {
    // Grava primeiro e só depois mostra na tela: se faltar espaço, quem chamou recebe o erro.
    const writePros = async (next: Professional[]) => {
      await AsyncStorage.setItem(KEYS.pros, JSON.stringify(next));
      setPros(next);
    };
    const writeReviews = async (next: Review[]) => {
      await AsyncStorage.setItem(KEYS.reviews, JSON.stringify(next));
      setReviews(next);
    };
    const writeOrders = async (next: Order[]) => {
      await AsyncStorage.setItem(KEYS.orders, JSON.stringify(next));
      setOrders(next);
    };

    // Perfis do aparelho aparecem antes dos de exemplo.
    const allPros = [...pros, ...professionals];
    const byId = new Map(allPros.map((p) => [p.id, p]));
    const reviewsByPro = new Map<string, Review[]>();
    for (const r of [...reviews].sort((a, b) => b.createdAt - a.createdAt)) {
      reviewsByPro.set(r.proId, [...(reviewsByPro.get(r.proId) ?? []), r]);
    }

    return {
      ready,
      allPros,
      myWork: user ? pros.filter((p) => p.ownerId === user.id) : [],
      myOrders: user ? orders.filter((o) => o.userId === user.id).sort((a, b) => b.createdAt - a.createdAt) : [],
      proById: (id) => byId.get(id),
      countByCategory: (category) => allPros.filter((p) => p.category === category).length,
      reviewsFor: (proId) => reviewsByPro.get(proId) ?? [],
      reviewById: (id) => reviews.find((r) => r.id === id),
      orderById: (id) => orders.find((o) => o.id === id),

      statsFor: (pro) => {
        const local = reviewsByPro.get(pro.id) ?? [];
        const sum = local.reduce((acc, r) => acc + r.rating, 0);
        if (pro.ownerId) {
          // Perfil novo: a nota vem só das avaliações feitas aqui.
          return { rating: local.length ? sum / local.length : null, reviewCount: local.length, jobs: local.length };
        }
        // Perfil de exemplo: as notas novas entram na média que ele já tinha.
        const jobs = pro.jobs + local.length;
        return { rating: (pro.rating * pro.jobs + sum) / jobs, reviewCount: local.length, jobs };
      },

      savePro: async (pro) => {
        const exists = pros.some((p) => p.id === pro.id);
        await writePros(exists ? pros.map((p) => (p.id === pro.id ? pro : p)) : [pro, ...pros]);
      },
      deletePro: async (id) => {
        await writePros(pros.filter((p) => p.id !== id));
      },

      addOrder: async (o) => {
        if (!user) throw new Error('Entre na sua conta para fazer pedidos.');
        const order: Order = { ...o, id: Crypto.randomUUID(), userId: user.id, createdAt: Date.now(), step: 1 };
        await writeOrders([order, ...orders]);
        return order.id;
      },
      advanceOrder: async (id) => {
        await writeOrders(orders.map((o) => (o.id === id ? { ...o, step: Math.min(o.step + 1, 4) } : o)));
      },
      addReview: async (orderId, { rating, text }) => {
        const order = orders.find((o) => o.id === orderId);
        if (!order || !user) return;
        const parts = user.name.trim().split(/\s+/);
        const author = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
        const review: Review = {
          id: Crypto.randomUUID(),
          proId: order.proId,
          userId: user.id,
          author,
          rating,
          text: text.trim(),
          createdAt: Date.now(),
        };
        await writeReviews([review, ...reviews]);
        await writeOrders(orders.map((o) => (o.id === orderId ? { ...o, reviewId: review.id } : o)));
      },
    };
  }, [ready, pros, reviews, orders, user]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLocal() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useLocal fora do LocalProvider');
  return v;
}
