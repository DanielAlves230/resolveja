import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Button, Field, Footer, Icon, icons, StepTape, text, usePage } from '../components';
import { bookingSteps } from '../data';
import { useBooking } from '../store';
import { colors, FORM_WIDTH, fonts, radius } from '../theme';
import type { ScreenProps } from '../navigation';

const MAX_MEDIA = 5;
const MIN_DESCRIPTION = 10;

export default function RequestScreen({ navigation }: ScreenProps<'Request'>) {
  const page = usePage(FORM_WIDTH);
  const { description, setDescription, address, setAddress, category, pro, openRequest } = useBooking();
  const [media, setMedia] = useState<string[]>([]);
  const [mediaError, setMediaError] = useState('');
  const ready = description.trim().length >= MIN_DESCRIPTION && address.trim().length > 0;

  async function pick() {
    setMediaError('');
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setMediaError('Sem acesso às fotos. Libere o acesso nos ajustes do celular para anexar imagens.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_MEDIA - media.length,
      quality: 0.7,
    });
    if (!res.canceled) setMedia((m) => [...m, ...res.assets.map((a) => a.uri)].slice(0, MAX_MEDIA));
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.concrete }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={[{ padding: 20, paddingTop: 8, gap: 20 }, page]} keyboardShouldPersistTaps="handled">
        <StepTape step={1} labels={bookingSteps} />
        <View style={{ gap: 4 }}>
          <Text style={text.title} accessibilityRole="header">O que precisa ser feito?</Text>
          <Text style={text.body}>
            {openRequest
              ? `Pedido aberto para ${category}. Quem aceitar primeiro atende você.`
              : `${category} com ${pro.name.split(' ')[0]}. Quanto mais detalhe, mais certo o orçamento.`}
          </Text>
        </View>

        <Field
          label="Descreva o problema"
          multiline
          value={description}
          onChangeText={setDescription}
          placeholder="Ex.: a pia da cozinha está vazando por baixo desde ontem"
          hint={description.trim().length < MIN_DESCRIPTION ? `Escreva pelo menos ${MIN_DESCRIPTION} caracteres.` : undefined}
        />

        <View style={{ gap: 6 }}>
          <Text style={text.label}>Fotos ou vídeos <Text style={{ fontFamily: fonts.regular, color: colors.muted }}>(opcional)</Text></Text>
          <View style={styles.media}>
            {media.map((uri) => (
              <View key={uri}>
                <Image source={{ uri }} style={styles.thumb} accessibilityLabel="Anexo" />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remover anexo"
                  hitSlop={8}
                  onPress={() => setMedia((m) => m.filter((u) => u !== uri))}
                  style={styles.remove}
                >
                  <Icon path={icons.close} size={14} color="#fff" strokeWidth={2.6} />
                </Pressable>
              </View>
            ))}
            {media.length < MAX_MEDIA && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Adicionar fotos ou vídeos"
                onPress={pick}
                style={({ pressed }) => [styles.slot, media.length === 0 && styles.slotWide, pressed && { backgroundColor: colors.tapeSoft }]}
              >
                <Icon path={icons.camera} size={26} />
                {media.length === 0 && <Text style={styles.slotText}>Adicionar fotos ou vídeos</Text>}
              </Pressable>
            )}
          </View>
          <Text style={text.muted}>Até {MAX_MEDIA} arquivos. Ajuda o profissional a chegar com o material certo.</Text>
          {!!mediaError && <Text accessibilityRole="alert" style={styles.error}>{mediaError}</Text>}
        </View>

        <Field
          label="Endereço do serviço"
          icon={icons.pin}
          value={address}
          onChangeText={setAddress}
          textContentType="fullStreetAddress"
          hint={openRequest || pro.ownerId ? 'Antes de aceitar, o profissional vê só o bairro.' : undefined}
        />
      </ScrollView>
      <Footer>
        <Button label="Escolher data e horário" disabled={!ready} style={{ flex: 1 }} onPress={() => navigation.navigate('Schedule')} />
      </Footer>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  media: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 76, height: 76, borderRadius: radius.md, backgroundColor: colors.line },
  remove: {
    position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12,
    backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.concrete,
  },
  slot: {
    width: 76, height: 76, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.paper,
  },
  slotWide: { width: '100%', height: 104 },
  slotText: { fontFamily: fonts.semi, fontSize: 15, color: colors.ink },
  error: { fontFamily: fonts.semi, fontSize: 14, color: colors.danger, backgroundColor: colors.dangerSoft, padding: 10, borderRadius: radius.md, overflow: 'hidden' },
});
