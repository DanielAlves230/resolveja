import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar, Button, Field, Footer, Icon, icons, text, usePage } from '../components';
import { initialsOf } from '../data';
import { useLocal } from '../local';
import { colors, FORM_WIDTH, fonts } from '../theme';
import type { ScreenProps } from '../navigation';

const words = ['', 'Ruim', 'Fraco', 'Bom', 'Muito bom', 'Excelente'];

export default function RateScreen({ navigation, route }: ScreenProps<'Rate'>) {
  const page = usePage(FORM_WIDTH);
  const { orderById, proById, addReview } = useLocal();
  const order = orderById(route.params.orderId);
  const pro = proById(order?.proId ?? '');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!order) {
    return (
      <View style={{ flex: 1, padding: 20, gap: 12, backgroundColor: colors.concrete }}>
        <Text style={text.title}>Pedido não encontrado</Text>
      </View>
    );
  }
  const proName = order.proName ?? 'Profissional';
  const first = proName.split(' ')[0];

  async function send() {
    if (busy || !order) return;
    setBusy(true);
    setError('');
    try {
      await addReview(order.id, { rating, text: comment });
      navigation.popTo('Home', { tab: 'orders' });
    } catch {
      setError('Não foi possível salvar a avaliação. Tente de novo.');
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.concrete }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={[{ padding: 20, gap: 20 }, page]} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <Avatar initials={pro?.initials ?? initialsOf(proName)} color={pro?.color ?? colors.muted} photo={pro?.photos?.[0]} size={80} />
          <Text style={[text.title, { textAlign: 'center' }]} accessibilityRole="header">Como foi o serviço de {first}?</Text>
          <Text style={[text.body, { textAlign: 'center' }]}>Sua nota fica salva neste aparelho e aparece no perfil de {first}.</Text>
        </View>

        {order.reviewId ? (
          <Text style={[text.strong, { textAlign: 'center' }]}>Você já avaliou este pedido.</Text>
        ) : (
          <>
            <View style={{ alignItems: 'center', gap: 6 }}>
              <View style={{ flexDirection: 'row', gap: 4 }} accessibilityRole="radiogroup" accessibilityLabel="Nota">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Pressable
                    key={n}
                    accessibilityRole="radio"
                    accessibilityLabel={`${n} ${n === 1 ? 'estrela' : 'estrelas'}, ${words[n].toLowerCase()}`}
                    accessibilityState={{ selected: n === rating, checked: n === rating }}
                    onPress={() => setRating(n)}
                    style={styles.star}
                  >
                    <Icon path={icons.star} size={44} color={n <= rating ? colors.ink : colors.muted} fill={n <= rating ? colors.tape : 'none'} strokeWidth={1.3} />
                  </Pressable>
                ))}
              </View>
              <Text style={styles.word}>{words[rating]}</Text>
            </View>

            <Field
              label="Comentário (opcional)"
              multiline
              value={comment}
              onChangeText={setComment}
              placeholder="O que ficou bom? Algo poderia ser melhor?"
              maxLength={500}
              hint={`${comment.length} de 500 caracteres`}
            />
            {!!error && <Text accessibilityRole="alert" style={[text.strong, { color: colors.danger }]}>{error}</Text>}
          </>
        )}
      </ScrollView>
      {!order.reviewId && (
        <Footer>
          <Button label={busy ? 'Enviando…' : 'Enviar avaliação'} disabled={busy} style={{ flex: 1 }} onPress={send} />
        </Footer>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: 10, marginTop: 12 },
  star: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center' },
  word: { fontFamily: fonts.title, fontSize: 22, color: colors.ink },
});
