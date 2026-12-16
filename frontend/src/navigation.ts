import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

export type Tab = 'home' | 'assistant' | 'orders' | 'work';

export type RootStackParamList = {
  Login: { notice?: string } | undefined;
  SignUp: undefined;
  /** Tela com as abas Início, Pedidos e Meu trabalho; `tab` diz qual aba está aberta. */
  Home: { tab?: Tab } | undefined;
  Professionals: undefined;
  Profile: undefined;
  Request: undefined;
  Schedule: undefined;
  Tracking: { orderId: string };
  Rate: { orderId: string };
  WorkForm: { id?: string } | undefined;
};

export type ScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, T>;
export type RootNav = NativeStackNavigationProp<RootStackParamList>;
