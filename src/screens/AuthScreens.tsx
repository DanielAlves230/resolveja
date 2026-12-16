import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthError, useAuth } from '../auth';
import { Button, Field, Icon, SideTape, Tape, text, useWide } from '../components';
import { categories } from '../data';
import { colors, fonts, radius } from '../theme';
import type { ScreenProps } from '../navigation';

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const wide = useWide();
  const form = (
    <View style={[styles.sheet, wide ? styles.sheetWide : { flex: 1 }]}>
      <View style={{ gap: 4 }}>
        <Text style={text.title}>{title}</Text>
        <Text style={text.body}>{subtitle}</Text>
      </View>
      {children}
    </View>
  );

  if (wide) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.concrete }}>
        <View style={styles.brand}>
          <SideTape width={34} />
          <View style={{ gap: 14 }}>
            <Text style={styles.logoWide} accessibilityRole="header">ResolveJá</Text>
            <Text style={[styles.heroSub, styles.heroSubWide]}>Doze serviços para a sua casa, com profissionais avaliados perto de você.</Text>
          </View>
          <View style={styles.services}>
            {categories.map((c) => (
              <View key={c.name} style={styles.service}>
                <Icon path={c.path} size={26} />
                <Text style={styles.serviceText}>{c.name}</Text>
              </View>
            ))}
          </View>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
          {form}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.concrete }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <SafeAreaView edges={['top']} style={styles.hero}>
            <Text style={styles.logo} accessibilityRole="header">ResolveJá</Text>
            <Text style={styles.heroSub}>Encanador, eletricista, diarista e mais nove serviços, com profissionais avaliados perto de você.</Text>
          </SafeAreaView>
          <Tape />
          {form}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function useSubmit(action: () => Promise<void>) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(e instanceof AuthError ? e.message : 'Não foi possível concluir. Tente novamente.');
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, submit };
}

export function LoginScreen({ navigation, route }: ScreenProps<'Login'>) {
  const { signIn, resetPassword, mode } = useAuth();
  const [notice, setNotice] = useState(route.params?.notice ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const passRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { error, busy, submit } = useSubmit(async () => {
    setNotice('');
    await signIn(email, password);
  });
  const reset = useSubmit(async () => {
    setNotice('');
    await resetPassword(email);
    setNotice(`Enviamos um link para redefinir a senha para ${email.trim().toLowerCase()}.`);
  });

  return (
    <Shell title="Entrar" subtitle="Acesse sua conta para contratar profissionais.">
      <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" placeholder="voce@email.com" returnKeyType="next" onSubmitEditing={() => passRef.current?.focus()} />
      <Field ref={passRef} label="Senha" value={password} onChangeText={setPassword} secureTextEntry textContentType="password" placeholder="Sua senha" returnKeyType="go" onSubmitEditing={submit} />
      {!!notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
      {!!(error || reset.error) && <Text accessibilityRole="alert" style={styles.error}>{error || reset.error}</Text>}
      <Button label={busy ? 'Entrando…' : 'Entrar'} onPress={submit} />
      {mode === 'supabase' && (
        <Pressable accessibilityRole="button" onPress={reset.submit} style={styles.link}>
          <Text style={[styles.linkText, styles.linkStrong]}>{reset.busy ? 'Enviando…' : 'Esqueci minha senha'}</Text>
        </Pressable>
      )}
      <Pressable accessibilityRole="button" onPress={() => navigation.navigate('SignUp')} style={styles.link}>
        <Text style={styles.linkText}>Ainda não tem conta? <Text style={styles.linkStrong}>Criar conta</Text></Text>
      </Pressable>
      {mode === 'local' && <Text style={styles.demo}>Modo demonstração: as contas ficam salvas só neste aparelho.</Text>}
    </Shell>
  );
}

export function SignUpScreen({ navigation }: ScreenProps<'SignUp'>) {
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const { error, busy, submit } = useSubmit(async () => {
    if (password !== confirm) throw new AuthError('As senhas não conferem.');
    const { needsConfirmation } = await signUp(name, email, password);
    if (needsConfirmation) {
      navigation.navigate('Login', {
        notice: `Conta criada! Enviamos um e-mail de confirmação para ${email.trim().toLowerCase()}. Confirme e depois entre.`,
      });
    }
  });

  return (
    <Shell title="Criar conta" subtitle="Leva menos de um minuto.">
      <Field label="Nome" value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" placeholder="Seu nome" />
      <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" placeholder="voce@email.com" />
      <Field label="Senha" value={password} onChangeText={setPassword} secureTextEntry textContentType="newPassword" placeholder="Mínimo de 6 caracteres" />
      <Field label="Confirmar senha" value={confirm} onChangeText={setConfirm} secureTextEntry textContentType="newPassword" placeholder="Repita a senha" returnKeyType="go" onSubmitEditing={submit} />
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Button label={busy ? 'Criando…' : 'Criar conta'} onPress={submit} />
      <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.link}>
        <Text style={styles.linkText}>Já tem conta? <Text style={styles.linkStrong}>Entrar</Text></Text>
      </Pressable>
    </Shell>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.tape, paddingHorizontal: 24, paddingTop: 40, paddingBottom: 20, gap: 10 },
  logo: { fontFamily: fonts.display, fontSize: 64, lineHeight: 64, color: colors.ink, letterSpacing: -0.5 },
  heroSub: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24, color: colors.ink, maxWidth: 330 },
  sheet: { padding: 24, paddingTop: 28, gap: 16, width: '100%', maxWidth: 520, alignSelf: 'center' },
  sheetWide: { maxWidth: 460 },
  brand: { width: '46%', backgroundColor: colors.tape, padding: 48, paddingRight: 72, justifyContent: 'space-between', gap: 40, overflow: 'hidden' },
  logoWide: { fontFamily: fonts.display, fontSize: 96, lineHeight: 96, color: colors.ink, letterSpacing: -1 },
  heroSubWide: { fontSize: 21, lineHeight: 29, maxWidth: 400 },
  services: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  service: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 12 },
  serviceText: { fontFamily: fonts.title, fontSize: 21, color: colors.ink },
  notice: { fontFamily: fonts.semi, fontSize: 14, lineHeight: 20, color: colors.ok, backgroundColor: colors.okSoft, padding: 12, borderRadius: radius.md, overflow: 'hidden' },
  demo: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.muted, textAlign: 'center' },
  error: { fontFamily: fonts.semi, fontSize: 14, lineHeight: 20, color: colors.danger, backgroundColor: colors.dangerSoft, padding: 12, borderRadius: radius.md, overflow: 'hidden' },
  link: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  linkText: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
  linkStrong: { fontFamily: fonts.bold, color: colors.ink, textDecorationLine: 'underline' },
});
