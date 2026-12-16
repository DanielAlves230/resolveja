import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Footer, Icon, icons, panel, StepTape, text, useAppWidth, usePage } from '../components';
import { bookingSteps, brl, days, firstOpenSlot, slotOpen, times } from '../data';
import { useBooking } from '../store';
import { useLocal } from '../local';
import { colors, FORM_WIDTH, fonts, radius } from '../theme';
import type { ScreenProps } from '../navigation';

export default function ScheduleScreen({ navigation }: ScreenProps<'Schedule'>) {
  const page = usePage(FORM_WIDTH);
  const { pro, openRequest, category, address, description, day, setDay, time, setTime, reset } = useBooking();
  const { addOrder } = useLocal();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const appWidth = useAppWidth();
  const [rowWidth, setRowWidth] = useState(appWidth - 40);
  const slotWidth = Math.floor((rowWidth - 16) / 3);
  const valid = slotOpen(day, time);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const orderId = await addOrder({
        proId: openRequest ? null : pro.id,
        proName: openRequest ? null : pro.name,
        workerId: openRequest ? undefined : pro.ownerId,
        category,
        description: description.trim(),
        address: address.trim(),
        when: `${days[day].label}, às ${times[time]}`,
        price: openRequest ? null : pro.price,
      });
      reset();
      navigation.navigate('Tracking', { orderId });
    } catch {
      setError('Não foi possível salvar o pedido. Tente de novo.');
    } finally {
      setBusy(false);
    }
  }

  const chooseDay = (i: number) => {
    setDay(i);
    if (!slotOpen(i, time)) setTime(firstOpenSlot(i));
  };

  const summary: { icon: string; text: string }[] = [
    { icon: icons.tool, text: openRequest ? `${category}, com quem aceitar primeiro` : `${category} com ${pro.name}` },
    { icon: icons.calendar, text: valid ? `${days[day].label}, às ${times[time]}` : 'Escolha um horário' },
    { icon: icons.pin, text: address },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.concrete }}>
      <ScrollView contentContainerStyle={[{ padding: 20, paddingTop: 8, gap: 20 }, page]}>
        <StepTape step={2} labels={bookingSteps} />
        <Text style={text.title} accessibilityRole="header">Quando fica bom para você?</Text>

        <View style={{ gap: 10 }}>
          <Text style={text.label}>Dia</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -20 }}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
            accessibilityRole="radiogroup"
          >
            {days.map((d, i) => {
              const on = i === day;
              return (
                <Pressable
                  key={d.key}
                  accessibilityRole="radio"
                  accessibilityLabel={d.label}
                  accessibilityState={{ selected: on, checked: on }}
                  onPress={() => chooseDay(i)}
                  style={[styles.day, on && styles.on]}
                >
                  <Text style={[styles.dayTop, on && { color: colors.tape }]}>{d.top}</Text>
                  <Text style={[styles.dayNum, on && { color: '#fff' }]}>{d.num}</Text>
                  <Text style={[styles.dayMonth, on && { color: '#fff' }]}>{d.month}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={{ gap: 10 }}>
          <Text style={text.label}>Horário de chegada</Text>
          <View style={styles.slots} accessibilityRole="radiogroup" onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
            {times.map((t, i) => {
              const open = slotOpen(day, i);
              const on = open && i === time;
              return (
                <Pressable
                  key={t}
                  accessibilityRole="radio"
                  accessibilityLabel={open ? t : `${t}, indisponível`}
                  accessibilityState={{ selected: on, checked: on, disabled: !open }}
                  disabled={!open}
                  onPress={() => setTime(i)}
                  style={[styles.slot, { width: slotWidth }, on && styles.on, !open && styles.closed]}
                >
                  <Text style={[styles.slotText, on && { color: '#fff' }, !open && { color: colors.muted, textDecorationLine: 'line-through' }]}>{t}</Text>
                </Pressable>
              );
            })}
          </View>
          {days[day].isToday && <Text style={text.muted}>Hoje, só horários com pelo menos 2 horas de antecedência.</Text>}
        </View>

        <View style={[panel.box, { gap: 12 }]}>
          <Text style={text.h2}>Resumo do pedido</Text>
          {summary.map((s) => (
            <View key={s.icon} style={styles.line}>
              <Icon path={s.icon} size={20} color={colors.muted} />
              <Text style={[text.body, { flex: 1 }]}>{s.text}</Text>
            </View>
          ))}
          {openRequest ? (
            <Text style={text.muted}>O preço da visita é o do profissional que aceitar e aparece no pedido.</Text>
          ) : (
            <View style={styles.total}>
              <Text style={text.body}>Visita a partir de</Text>
              <Text style={styles.totalValue}>{brl(pro.price)}</Text>
            </View>
          )}
        </View>
        {!!error && <Text accessibilityRole="alert" style={[text.strong, { color: colors.danger }]}>{error}</Text>}
      </ScrollView>
      <Footer>
        <Button label={busy ? 'Confirmando…' : openRequest ? 'Publicar pedido' : 'Confirmar pedido'} disabled={!valid || busy} style={{ flex: 1 }} onPress={confirm} />
      </Footer>
    </View>
  );
}

const styles = StyleSheet.create({
  day: {
    width: 68, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.paper,
    alignItems: 'center', borderWidth: 1.5, borderColor: colors.paper,
  },
  on: { backgroundColor: colors.ink, borderColor: colors.ink },
  dayTop: { fontFamily: fonts.semi, fontSize: 13, color: colors.muted },
  dayNum: { fontFamily: fonts.title, fontSize: 28, lineHeight: 32, color: colors.ink },
  dayMonth: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: {
    minHeight: 48, borderRadius: radius.md, backgroundColor: colors.paper, borderWidth: 1.5, borderColor: colors.paper,
    alignItems: 'center', justifyContent: 'center',
  },
  closed: { backgroundColor: 'transparent', borderColor: colors.line },
  slotText: { fontFamily: fonts.title, fontSize: 20, color: colors.ink },
  line: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  total: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline',
    borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12,
  },
  totalValue: { fontFamily: fonts.title, fontSize: 28, color: colors.ink },
});
