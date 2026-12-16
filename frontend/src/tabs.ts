import { icons, type TabItem } from './components';
import { chatAvailable } from './chat';
import { useLocal } from './local';
import type { Tab } from './navigation';

/** As abas do app, usadas na barra de baixo (celular) e no menu lateral (computador). */
export function useTabs(): TabItem<Tab>[] {
  const { myOrders, requests } = useLocal();
  return [
    { key: 'home', label: 'Início', icon: icons.home },
    // O assistente só aparece com o backend configurado (Supabase ou servidor local).
    ...(chatAvailable ? [{ key: 'assistant' as const, label: 'Assistente', icon: icons.sparkle }] : []),
    { key: 'orders', label: 'Pedidos', icon: icons.orders, dot: myOrders.some((o) => o.step >= 4 && !o.reviewId) },
    { key: 'work', label: 'Meu trabalho', icon: icons.work, dot: requests.length > 0 },
  ];
}
