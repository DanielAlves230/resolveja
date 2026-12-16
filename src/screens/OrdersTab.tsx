import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar, Badge, Button, Grid, Icon, icons, panel, Stars, TabHeader, text, usePage } from '../components';
import { fmtDate, initialsOf, trackingSteps } from '../data';
import { useLocal } from '../local';
import { hasRealWorker, isWaiting, type Order } from '../orders';
import { colors, fonts } from '../theme';
import type { RootNav, Tab } from '../navigation';

/** Situação do pedido em palavras, para o selo do cartão. */
function statusOf(o: Order): { label: string; tone: 'ok' | 'tape' } {
  if (isWaiting(o)) return { label: 'Esperando aceite', tone: 'tape' };
  if (hasRealWorker(o) && o.step === 1) return { label: 'Aceito', tone: 'ok' };
  if (o.step < trackingSteps.length) return { label: trackingSteps[o.step - 1].title, tone: 'tape' };
  if (!o.reviewId) return { label: 'Falta avaliar', tone: 'tape' };
  return { label: 'Concluído', tone: 'ok' };
}

export function OrderCard({ order, navigation, compact }: { order: Order; navigation: RootNav; compact?: boolean }) {
  const { proById, reviewById } = useLocal();
  const pro = proById(order.proId ?? '');
  const who = order.proName ? `com ${order.proName}` : 'aberto a profissionais';
  const review = order.reviewId ? reviewById(order.reviewId) : undefined;
  const status = statusOf(order);
  const needsReview = order.step >= trackingSteps.length && !order.reviewId;

  // O botão "Avaliar" fica fora da área clicável do cartão: botão dentro de botão não vale na web.
  return (
    <View style={[panel.box, styles.card]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${order.category}, ${who}, ${status.label}`}
        onPress={() => navigation.navigate('Tracking', { orderId: order.id })}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.6 }]}
      >
        <View style={styles.top}>
          <Avatar initials={pro?.initials ?? (initialsOf(order.proName ?? '') || '?')} color={pro?.color ?? colors.muted} photo={pro?.photos?.[0]} size={44} />
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={text.strong} numberOfLines={1}>{order.category}</Text>
            <Text style={text.muted} numberOfLines={1}>{who}</Text>
          </View>
          <Badge label={status.label} tone={status.tone} />
        </View>

        <View style={styles.when}>
          <Icon path={icons.calendar} size={16} color={colors.muted} />
          <Text style={text.muted}>{order.when}</Text>
        </View>

        {!compact && !!order.description && <Text style={text.body} numberOfLines={2}>{order.description}</Text>}

        {review && (
          <View style={styles.review}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={styles.reviewLabel}>Sua avaliação, {fmtDate(review.createdAt)}</Text>
              <Stars value={review.rating} />
            </View>
            {!!review.text && <Text style={text.body} numberOfLines={compact ? 2 : 4}>“{review.text}”</Text>}
          </View>
        )}
      </Pressable>
      {needsReview && (
        <Button label="Avaliar o serviço" variant="tape" icon={icons.star} onPress={() => navigation.navigate('Rate', { orderId: order.id })} />
      )}
    </View>
  );
}

export function OrdersTab({ navigation, openTab }: { navigation: RootNav; openTab: (t: Tab) => void }) {
  const { myOrders } = useLocal();
  const page = usePage();
  const open = myOrders.filter((o) => o.step < trackingSteps.length || !o.reviewId);
  const done = myOrders.filter((o) => !open.includes(o));

  return (
    <View style={{ flex: 1, backgroundColor: colors.concrete }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <TabHeader
          title="Seus pedidos"
          subtitle={myOrders.length ? `${myOrders.length} ${myOrders.length === 1 ? 'pedido salvo' : 'pedidos salvos'} neste aparelho` : 'Tudo o que você contratar fica aqui.'}
        />
        <View style={[styles.body, page]}>
          {myOrders.length === 0 && (
            <View style={[panel.box, styles.empty]}>
              <View style={styles.emptyIcon}><Icon path={icons.orders} size={28} /></View>
              <Text style={text.h2}>Nenhum pedido ainda</Text>
              <Text style={[text.body, { textAlign: 'center' }]}>
                Escolha um serviço, marque o dia e acompanhe por aqui. Depois você avalia o profissional.
              </Text>
              <Button label="Encontrar um profissional" onPress={() => openTab('home')} style={{ alignSelf: 'stretch' }} />
            </View>
          )}

          {open.length > 0 && (
            <View style={{ gap: 10 }}>
              <Text style={text.h2}>Em aberto</Text>
              <Grid>{open.map((o) => <OrderCard key={o.id} order={o} navigation={navigation} />)}</Grid>
            </View>
          )}

          {done.length > 0 && (
            <View style={{ gap: 10 }}>
              <Text style={text.h2}>Concluídos</Text>
              <Grid>{done.map((o) => <OrderCard key={o.id} order={o} navigation={navigation} />)}</Grid>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, gap: 24 },
  card: { gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  when: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  review: { gap: 4, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  reviewLabel: { fontFamily: fonts.semi, fontSize: 13, color: colors.muted },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 28 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.tape, alignItems: 'center', justifyContent: 'center' },
});
