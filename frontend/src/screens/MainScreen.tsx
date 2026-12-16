import React from 'react';
import { View } from 'react-native';
import { TabBar, useWide } from '../components';
import { useTabs } from '../tabs';
import { colors } from '../theme';
import type { ScreenProps, Tab } from '../navigation';
import { chatAvailable } from '../chat';
import { AssistantTab } from './AssistantTab';
import { HomeTab } from './HomeTab';
import { OrdersTab } from './OrdersTab';
import { WorkTab } from './WorkTab';

/**
 * As abas do app. Todas ficam montadas (só a ativa aparece),
 * então a busca e a rolagem de cada uma continuam onde você deixou.
 */
export default function MainScreen({ navigation, route }: ScreenProps<'Home'>) {
  // A aba aberta fica nos parâmetros da rota: assim outras telas podem abrir uma aba
  // direto, por exemplo navigation.popTo('Home', { tab: 'orders' }) depois de avaliar.
  const tab: Tab = route.params?.tab ?? 'home';
  const setTab = (t: Tab) => navigation.setParams({ tab: t });
  const items = useTabs();
  const wide = useWide(); // no computador, quem troca de aba é o menu lateral

  const pane = (key: Tab) => ({ flex: 1, display: tab === key ? ('flex' as const) : ('none' as const) });

  return (
    <View style={{ flex: 1, backgroundColor: colors.concrete }}>
      <View style={pane('home')}><HomeTab navigation={navigation} openTab={setTab} /></View>
      {chatAvailable && <View style={pane('assistant')}><AssistantTab navigation={navigation} /></View>}
      <View style={pane('orders')}><OrdersTab navigation={navigation} openTab={setTab} /></View>
      <View style={pane('work')}><WorkTab navigation={navigation} /></View>
      {!wide && <TabBar items={items} value={tab} onChange={setTab} />}
    </View>
  );
}
