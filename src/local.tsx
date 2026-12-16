import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { useAuth } from './auth';
import { professionals, Professional } from './data';
import { accept, advance, assertCanCancel, complete, DONE, hasRealWorker, jobsOf, Order, OrderError, release, requestsFor } from './orders';

/**
 * Dados guardados no próprio aparelho (AsyncStorage; no navegador, localStorage):
 * - perfis de profissional que o usuário cadastrou ("Meu trabalho");
 * - avaliações escritas depois de um serviço;
 * - pedidos feitos e o andamento de cada um (as regras ficam em src/orders.ts).
 * Não há servidor: outra pessoa, em outro aparelho, não vê esses dados. Duas contas
 * no mesmo aparelho veem: uma pede, a outra aceita em "Meu trabalho".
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

type NewOrder = Pick<Order, 'proId' | 'proName' | 'workerId' | 'category' | 'description' | 'address' | 'when' | 'price'>;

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
  addOrder: (o: NewOrder) => Promise<string>;
  /** Só para os perfis de exemplo, que não têm ninguém do outro lado. */
  advanceDemo: (id: string) => Promise<void>;
  cancelOrder: (id: string) => Promise<void>;

  /** Lado do profissional. */
  requests: Order[];
  jobs: Order[];
  /** Quantas contas, fora a do usuário, fazem esse serviço e podem aceitar um pedido aberto. */
  workersIn: (category: string) => number;
  acceptJob: (id: string) => Promise<void>;
  releaseJob: (id: string) => Promise<void>;
  advanceJob: (id: string) => Promise<void>;
  completeJob: (id: string, note: string) => Promise<void>;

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
    const load = async () => {
      const [p, r, o] = await Promise.all([readList<Professional>(KEYS.pros), readList<Review>(KEYS.reviews), readList<Order>(KEYS.orders)]);
      setPros(p);
      setReviews(r);
      setOrders(o);
      setReady(true);
    };
    load();

    // No navegador, outra aba pode estar com outra conta: o pedido feito numa aparece na outra.
    if (Platform.OS !== 'web') return;
    const onStorage = (e: StorageEvent) => {
      if (e.key && Object.values(KEYS).includes(e.key)) load();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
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
    /** Lê o pedido de novo antes de mudar: se outra pessoa aceitou nesse meio-tempo, a regra barra. */
    const changeOrder = async (id: string, change: (o: Order) => Order) => {
      const fresh = await readList<Order>(KEYS.orders);
      const current = fresh.find((o) => o.id === id);
      if (!current) {
        setOrders(fresh);
        throw new OrderError('Este pedido foi cancelado.');
      }
      try {
        const changed = change(current);
        await writeOrders(fresh.map((o) => (o.id === id ? changed : o)));
      } catch (err) {
        setOrders(fresh); // a tela passa a mostrar a situação atual
        throw err;
      }
    };
    const me = () => {
      if (!user) throw new OrderError('Entre na sua conta.');
      return user.id;
    };
    const myPros = user ? pros.filter((p) => p.ownerId === user.id) : [];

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
      myWork: myPros,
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
          // Perfil novo: a nota vem só das avaliações feitas aqui, e os serviços, dos pedidos concluídos.
          const jobs = orders.filter((o) => o.proId === pro.id && o.step >= DONE).length;
          return { rating: local.length ? sum / local.length : null, reviewCount: local.length, jobs };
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
        const order: Order = {
          ...o,
          id: Crypto.randomUUID(),
          userId: user.id,
          clientName: user.name.trim().split(/\s+/)[0],
          createdAt: Date.now(),
          step: 1,
        };
        await writeOrders([order, ...(await readList<Order>(KEYS.orders))]);
        return order.id;
      },
      advanceDemo: (id) =>
        changeOrder(id, (o) => {
          if (hasRealWorker(o)) throw new OrderError('Quem avança este pedido é o profissional.');
          return { ...o, step: Math.min(o.step + 1, DONE) };
        }),
      cancelOrder: async (id) => {
        const fresh = await readList<Order>(KEYS.orders);
        const order = fresh.find((o) => o.id === id);
        try {
          if (order) assertCanCancel(order, me());
        } catch (err) {
          setOrders(fresh);
          throw err;
        }
        await writeOrders(fresh.filter((o) => o.id !== id));
      },

      requests: user ? requestsFor(orders, user.id, myPros.map((p) => p.category)) : [],
      jobs: user ? jobsOf(orders, user.id) : [],
      workersIn: (category) => new Set(pros.filter((p) => p.category === category && p.ownerId !== user?.id).map((p) => p.ownerId)).size,
      acceptJob: (id) =>
        changeOrder(id, (o) => {
          const profile = byId.get(o.proId ?? '') ?? myPros.find((p) => p.category === o.category);
          if (!profile) throw new OrderError(`Cadastre um serviço de ${o.category} para aceitar este pedido.`);
          return accept(o, { userId: me(), proId: profile.id, proName: profile.name, price: profile.price }, Date.now());
        }),
      releaseJob: (id) => changeOrder(id, (o) => release(o, me())),
      advanceJob: (id) => changeOrder(id, (o) => advance(o, me())),
      completeJob: (id, note) => changeOrder(id, (o) => complete(o, me(), note, Date.now())),

      addReview: async (orderId, { rating, text }) => {
        const order = orders.find((o) => o.id === orderId);
        if (!order?.proId || !user) return;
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
        await changeOrder(orderId, (o) => ({ ...o, reviewId: review.id }));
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
