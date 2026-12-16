import React from 'react';
import { View } from 'react-native';
import { icons, TabBar, TabItem } from '../components';
import { useLocal } from '../local';
import { colors } from '../theme';
import type { ScreenProps, Tab } from '../navigation';
import { chatAvailable } from '../chat';
import { AssistantTab } from './AssistantTab';
import { HomeTab } from './HomeTab';
import { OrdersTab } from './OrdersTab';
import { WorkTab } from './WorkTab';

/**
 * As três abas do app. Todas ficam montadas (só a ativa aparece),
 * então a busca e a rolagem de cada uma continuam onde você deixou.
 */
export default function MainScreen({ navigation, route }: ScreenProps<'Home'>) {
  // A aba aberta fica nos parâmetros da rota: assim outras telas podem abrir uma aba
  // direto, por exemplo navigation.popTo('Home', { tab: 'orders' }) depois de avaliar.
  const tab: Tab = route.params?.tab ?? 'home';
  const setTab = (t: Tab) => navigation.setParams({ tab: t });
  const { myOrders } = useLocal();

  const items: TabItem<Tab>[] = [
    { key: 'home', label: 'Início', icon: icons.home },
    // O assistente só aparece com o backend configurado (Supabase ou servidor local).
    ...(chatAvailable ? [{ key: 'assistant' as const, label: 'Assistente', icon: icons.sparkle }] : []),
    { key: 'orders', label: 'Pedidos', icon: icons.orders, dot: myOrders.some((o) => o.step >= 4 && !o.reviewId) },
    { key: 'work', label: 'Meu trabalho', icon: icons.work },
  ];

  const pane = (key: Tab) => ({ flex: 1, display: tab === key ? ('flex' as const) : ('none' as const) });

  return (
    <View style={{ flex: 1, backgroundColor: colors.concrete }}>
      <View style={pane('home')}><HomeTab navigation={navigation} openTab={setTab} /></View>
      {chatAvailable && <View style={pane('assistant')}><AssistantTab navigation={navigation} /></View>}
      <View style={pane('orders')}><OrdersTab navigation={navigation} openTab={setTab} /></View>
      <View style={pane('work')}><WorkTab navigation={navigation} /></View>
      <TabBar items={items} value={tab} onChange={setTab} />
    </View>
  );
}
