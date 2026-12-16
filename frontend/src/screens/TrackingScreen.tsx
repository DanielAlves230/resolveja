import React, { useLayoutEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar, Badge, Button, Footer, Icon, icons, panel, Stars, StepTape, text, usePage } from '../components';
import { bookingSteps, brl, fmtDate, initialsOf, trackingSteps } from '../data';
import { useLocal } from '../local';
import { hasRealWorker, isWaiting, OrderError } from '../orders';
import { useBooking } from '../store';
import { colors, FORM_WIDTH, fonts, radius } from '../theme';
import type { ScreenProps } from '../navigation';

export default function TrackingScreen({ navigation, route }: ScreenProps<'Tracking'>) {
  const page = usePage(FORM_WIDTH);
  const { orderById, proById, reviewById, advanceDemo, cancelOrder, workersIn } = useLocal();
  const { setProId, setCategory } = useBooking();
  const order = orderById(route.params.orderId);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState('');

  // "Fechar" leva para a aba de pedidos; o pedido continua salvo lá.
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          accessibilityRole="button"
          hitSlop={10}
          onPress={() => navigation.popTo('Home', { tab: 'orders' })}
          style={{ paddingHorizontal: Platform.OS === 'web' ? 20 : 4, minHeight: 44, justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: colors.ink }}>Fechar</Text>
        </Pressable>
      ),
    });
  }, [navigation]);

  if (!order) {
    return (
      <View style={{ flex: 1, padding: 20, gap: 12, backgroundColor: colors.concrete }}>
        <Text style={text.title}>Pedido não encontrado</Text>
        <Text style={text.body}>Ele pode ter sido cancelado ou apagado deste aparelho.</Text>
      </View>
    );
  }

  const orderId = order.id;
  const pro = proById(order.proId ?? '');
  const proName = order.proName;
  const first = proName?.split(' ')[0] ?? '';
  const step = order.step;
  const done = step >= trackingSteps.length;
  const review = order.reviewId ? reviewById(order.reviewId) : undefined;
  const waiting = isWaiting(order);
  const real = hasRealWorker(order);
  const nobodyLeft = waiting && !proName && workersIn(order.category) <= (order.declinedBy?.length ?? 0);

  const title = done
    ? 'Serviço concluído'
    : waiting
      ? proName ? `Esperando ${first} aceitar` : nobodyLeft ? 'Ninguém pôde atender' : 'Esperando alguém aceitar'
      : real && step === 1 ? `${first} aceitou seu pedido` : 'Pedido confirmado';

  // Com profissional de verdade, a primeira etapa conta se ele já respondeu.
  const detailOf = (i: number) => {
    if (i > 0 || !real) return trackingSteps[i].detail;
    if (!waiting) return `${first} aceitou e vai no horário combinado.`;
    return proName ? `${first} vê o pedido em "Meu trabalho" e responde por lá.` : 'Quem aceitar primeiro atende. O nome aparece aqui.';
  };

  async function cancel() {
    if (!confirmCancel) {
      setConfirmCancel(true);
      return;
    }
    try {
      await cancelOrder(orderId);
      navigation.popTo('Home', { tab: 'orders' });
    } catch (err) {
      setConfirmCancel(false);
      setError(err instanceof OrderError ? err.message : 'Não foi possível cancelar. Tente de novo.');
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.concrete }}>
      <ScrollView contentContainerStyle={[{ padding: 20, paddingTop: 8, gap: 20 }, page]}>
        <StepTape step={3} labels={bookingSteps} />
        <Text style={text.title} accessibilityRole="header">{title}</Text>

        {waiting && !!order.declinedBy?.length && (
          <View style={styles.notice} accessibilityRole="alert">
            <Text style={text.body}>
              {nobodyLeft
                ? `Ninguém de ${order.category} com conta neste aparelho pôde atender. Você pode cancelar e escolher outro profissional da lista.`
                : `Um profissional não pôde atender. Seu pedido está aberto para os outros de ${order.category}.`}
            </Text>
          </View>
        )}

        <View style={[panel.box, styles.pro]}>
          <Avatar initials={pro?.initials ?? (initialsOf(proName ?? '') || '?')} color={pro?.color ?? colors.muted} photo={pro?.photos?.[0]} size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={text.strong}>{proName ?? 'Pedido aberto'}</Text>
            <Text style={text.muted}>{order.category}{real && order.price !== null ? `, visita a partir de ${brl(order.price)}` : ''}</Text>
            <View style={styles.when}>
              <Icon path={icons.calendar} size={16} color={colors.muted} />
              <Text style={text.muted}>{order.when}</Text>
            </View>
          </View>
        </View>

        {!!order.description && (
          <View style={{ gap: 4 }}>
            <Text style={text.label}>O que você pediu</Text>
            <Text style={text.body}>{order.description}</Text>
          </View>
        )}

        <View accessibilityRole="list">
          {trackingSteps.map((s, i) => {
            const reached = i < step;
            const current = i === step - 1 && !done;
            const last = i === trackingSteps.length - 1;
            return (
              <View key={s.title} style={styles.row} accessible accessibilityLabel={`${s.title}${reached ? ', concluído' : ', pendente'}`}>
                <View style={styles.rail}>
                  <View style={[styles.dot, reached && styles.dotDone, current && styles.dotNow]}>
                    {reached && !current && <Icon path={icons.check} size={16} color="#fff" strokeWidth={2.8} />}
                    {current && <View style={styles.pulse} />}
                    {!reached && <Text style={styles.dotNum}>{i + 1}</Text>}
                  </View>
                  {!last && <View style={[styles.track, i + 1 < step && styles.trackDone]} />}
                </View>
                <View style={[styles.copy, !last && { paddingBottom: 22 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={[styles.title, !reached && { color: colors.muted, fontFamily: fonts.medium }]}>{s.title}</Text>
                    {current && <Badge label="Agora" tone="tape" />}
                  </View>
                  {(reached || i === step) && <Text style={text.muted}>{detailOf(i)}</Text>}
                </View>
              </View>
            );
          })}
        </View>

        {!!order.deliveryNote && (
          <View style={[panel.box, { gap: 6 }]}>
            <Text style={text.h2}>O que foi feito</Text>
            <Text style={text.body}>{order.deliveryNote}</Text>
            <Text style={text.muted}>Escrito por {first}{order.completedAt ? ` em ${fmtDate(order.completedAt)}` : ''}.</Text>
          </View>
        )}

        {review && (
          <View style={[panel.box, { gap: 6 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={text.h2}>Sua avaliação</Text>
              <Stars value={review.rating} size={16} />
            </View>
            {!!review.text && <Text style={text.body}>“{review.text}”</Text>}
            <Text style={text.muted}>Enviada em {fmtDate(review.createdAt)}. Aparece no perfil de {first}.</Text>
          </View>
        )}
        {!!error && <Text accessibilityRole="alert" style={[text.strong, { color: colors.danger }]}>{error}</Text>}
      </ScrollView>
      <Footer>
        {!done && !real && (
          <Button label="Avançar etapa (demonstração)" variant="secondary" style={{ flex: 1 }} onPress={() => advanceDemo(order.id)} />
        )}
        {waiting && (
          <Button label={confirmCancel ? 'Confirmar cancelamento' : 'Cancelar pedido'} variant="secondary" style={{ flex: 1 }} onPress={cancel} />
        )}
        {!done && real && !waiting && <Text style={[text.muted, { flex: 1, textAlign: 'center' }]}>{first} atualiza cada etapa por aqui.</Text>}
        {done && !review && (
          <Button label="Avaliar o serviço" variant="tape" icon={icons.star} style={{ flex: 1 }} onPress={() => navigation.navigate('Rate', { orderId: order.id })} />
        )}
        {done && review && pro && (
          <Button
            label="Contratar de novo"
            style={{ flex: 1 }}
            onPress={() => { setProId(pro.id); setCategory(pro.category); navigation.navigate('Request'); }}
          />
        )}
      </Footer>
    </View>
  );
}

const DOT = 30;

const styles = StyleSheet.create({
  pro: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  notice: { backgroundColor: colors.tapeSoft, borderRadius: radius.md, padding: 12 },
  when: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  row: { flexDirection: 'row', gap: 14 },
  rail: { width: DOT, alignItems: 'center' },
  dot: {
    width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 1.5, borderColor: colors.line,
    backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center',
  },
  dotDone: { backgroundColor: colors.ink, borderColor: colors.ink },
  dotNow: { backgroundColor: colors.tape, borderColor: colors.ink, borderWidth: 2 },
  pulse: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.ink },
  dotNum: { fontFamily: fonts.title, fontSize: 15, color: colors.muted },
  track: { flex: 1, width: 4, marginVertical: 3, borderRadius: 2, backgroundColor: colors.line },
  trackDone: { backgroundColor: colors.tape },
  copy: { flex: 1, paddingTop: 4, gap: 3 },
  title: { fontFamily: fonts.semi, fontSize: 16, color: colors.ink },
});
