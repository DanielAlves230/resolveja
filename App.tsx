import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { createNavigationContainerRef, NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold } from '@expo-google-fonts/barlow';
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed';
import { BookingProvider } from './src/store';
import { AuthProvider, useAuth } from './src/auth';
import { LocalProvider, useLocal } from './src/local';
import { LoginScreen, SignUpScreen } from './src/screens/AuthScreens';
import { useWide } from './src/components';
import { Sidebar } from './src/Sidebar';
import { colors, fonts, MAX_APP_WIDTH } from './src/theme';
import type { RootStackParamList, Tab } from './src/navigation';
import MainScreen from './src/screens/MainScreen';
import WorkFormScreen from './src/screens/WorkFormScreen';
import ProfessionalsScreen from './src/screens/ProfessionalsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import RequestScreen from './src/screens/RequestScreen';
import ScheduleScreen from './src/screens/ScheduleScreen';
import TrackingScreen from './src/screens/TrackingScreen';
import RateScreen from './src/screens/RateScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

/** Título da janela no navegador e no app instalado. */
const documentTitle = {
  formatter: (options: Record<string, unknown> | undefined) => (options?.title ? `${options.title} - ResolveJá` : 'ResolveJá'),
};

const navTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.concrete, primary: colors.ink, text: colors.ink, card: colors.concrete, border: colors.line },
};

function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.tape }}>
      <ActivityIndicator color={colors.ink} />
    </View>
  );
}

export default function App() {
  const [loaded] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
  });

  const wide = useWide();
  if (!loaded) return <Loading />;

  return (
    <SafeAreaProvider>
      <View style={frame.page}>
        <View style={wide ? frame.wide : frame.app}>
          <AuthProvider>
            <LocalProvider>
              <BookingProvider>
                <NavigationContainer ref={navigationRef} theme={navTheme} documentTitle={documentTitle}>
                  <StatusBar style="dark" />
                  <Layout />
                </NavigationContainer>
              </BookingProvider>
            </LocalProvider>
          </AuthProvider>
        </View>
      </View>
    </SafeAreaProvider>
  );
}

// Em janelas estreitas do navegador, o app aparece numa coluna de celular no meio da tela.
const frame = StyleSheet.create({
  page: Platform.OS === 'web' ? { flex: 1, backgroundColor: colors.ink, alignItems: 'center' } : { flex: 1 },
  app:
    Platform.OS === 'web'
      ? { flex: 1, width: '100%', maxWidth: MAX_APP_WIDTH, overflow: 'hidden', backgroundColor: colors.concrete, boxShadow: '0 0 40px rgba(0,0,0,0.35)' }
      : { flex: 1 },
  wide: { flex: 1, width: '100%', backgroundColor: colors.concrete },
});

/** A aba aberta na tela Home. As outras telas ficam por cima, então a aba de origem continua marcada. */
function useCurrentTab(): Tab {
  const [tab, setTab] = useState<Tab>('home');
  useEffect(
    () =>
      navigationRef.addListener('state', () => {
        const home = navigationRef.getRootState()?.routes.find((r) => r.name === 'Home');
        setTab((home?.params as RootStackParamList['Home'])?.tab ?? 'home');
      }),
    [],
  );
  return tab;
}

/** No computador, o menu lateral fica ao lado das telas; no celular, só as telas. */
function Layout() {
  const { user } = useAuth();
  const wide = useWide();
  const tab = useCurrentTab();
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      {wide && user && <Sidebar tab={tab} onChange={(t) => navigationRef.navigate('Home', { tab: t }, { pop: true })} />}
      <View style={{ flex: 1 }}><RootNavigator /></View>
    </View>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();
  const { ready } = useLocal();
  if (loading || !ready) return <Loading />;

  return (
    <Stack.Navigator
      screenOptions={{
        headerTintColor: colors.ink,
        headerTitleStyle: { fontFamily: fonts.title, fontSize: 20, color: colors.ink },
        headerStyle: { backgroundColor: colors.concrete },
        headerShadowVisible: false,
        headerBackTitle: 'Voltar',
        headerBackTitleStyle: { fontFamily: fonts.medium },
        contentStyle: { backgroundColor: colors.concrete },
      }}
    >
      {!user ? (
        <>
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="SignUp" component={SignUpScreen} options={{ headerShown: false }} />
        </>
      ) : (
        <>
          <Stack.Screen name="Home" component={MainScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Professionals" component={ProfessionalsScreen} options={{ title: 'Profissionais' }} />
          <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Perfil' }} />
          <Stack.Screen name="Request" component={RequestScreen} options={{ title: 'Novo pedido' }} />
          <Stack.Screen name="Schedule" component={ScheduleScreen} options={{ title: 'Novo pedido' }} />
          <Stack.Screen name="Tracking" component={TrackingScreen} options={{ title: 'Seu pedido', headerBackVisible: false, headerLeft: () => null, gestureEnabled: false }} />
          <Stack.Screen name="Rate" component={RateScreen} options={{ title: 'Avaliação' }} />
          <Stack.Screen name="WorkForm" component={WorkFormScreen} options={{ title: 'Novo serviço' }} />
        </>
      )}
    </Stack.Navigator>
  );
}
