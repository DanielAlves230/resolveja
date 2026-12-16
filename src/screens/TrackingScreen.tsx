import React, { useLayoutEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar, Badge, Button, Footer, Icon, icons, panel, Stars, StepTape, text } from '../components';
import { bookingSteps, fmtDate, initialsOf, trackingSteps } from '../data';
import { useLocal } from '../local';
import { useBooking } from '../store';
import { colors, fonts } from '../theme';
import type { ScreenProps } from '../navigation';

export default function TrackingScreen({ navigation, route }: ScreenProps<'Tracking'>) {
  const { orderById, proById, reviewById, advanceOrder } = useLocal();
  const { setProId, setCategory } = useBooking();
  const order = orderById(route.params.orderId);

  // "Fechar" leva para a aba de pedidos; o pedido continua salvo lá.
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          accessibilityRole="button"
          hitSlop={10}
          onPress={() => navigation.popTo('Home', { tab: 'orders' })}
          style={{ paddingHorizontal: 4, minHeight: 44, justifyContent: 'center' }}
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
        <Text style={text.body}>Ele pode ter sido apagado deste aparelho.</Text>
      </View>
    );
  }

  const pro = proById(order.proId);
  const step = order.step;
  const done = step >= trackingSteps.length;
  const review = order.reviewId ? reviewById(order.reviewId) : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: colors.concrete }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 20 }}>
        <StepTape step={3} labels={bookingSteps} />
        <Text style={text.title} accessibilityRole="header">{done ? 'Serviço concluído' : 'Pedido confirmado'}</Text>

        <View style={[panel.box, styles.pro]}>
          <Avatar initials={pro?.initials ?? initialsOf(order.proName)} color={pro?.color ?? colors.muted} photo={pro?.photos?.[0]} size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={text.strong}>{order.proName}</Text>
            <Text style={text.muted}>{order.category}</Text>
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
                  {(reached || i === step) && <Text style={text.muted}>{s.detail}</Text>}
                </View>
              </View>
            );
          })}
        </View>

        {review && (
          <View style={[panel.box, { gap: 6 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={text.h2}>Sua avaliação</Text>
              <Stars value={review.rating} size={16} />
            </View>
            {!!review.text && <Text style={text.body}>“{review.text}”</Text>}
            <Text style={text.muted}>Enviada em {fmtDate(review.createdAt)}. Aparece no perfil de {order.proName.split(' ')[0]}.</Text>
          </View>
        )}
      </ScrollView>
      <Footer>
        {!done && (
          <Button label="Avançar etapa (demonstração)" variant="secondary" style={{ flex: 1 }} onPress={() => advanceOrder(order.id)} />
        )}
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
