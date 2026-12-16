import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge, Button, Field, Icon, icons, panel, Stars, text } from '../components';
import { brl, categories, fmtDate } from '../data';
import { useLocal } from '../local';
import { areaOf, IN_PROGRESS, isDone, isWaiting, MIN_NOTE, ON_THE_WAY, OrderError, type Order } from '../orders';
import { colors } from '../theme';

/**
 * Um pedido visto pelo profissional: aceitar ou recusar, avisar o andamento e concluir com uma nota.
 * O erro vai para a aba (onNotice): se outra pessoa aceitou antes, este cartão some da tela.
 */
export function JobCard({ order, onNotice }: { order: Order; onNotice: (message: string) => void }) {
  const { acceptJob, releaseJob, advanceJob, completeJob, reviewById } = useLocal();
  const [note, setNote] = useState('');
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [busy, setBusy] = useState(false);

  const waiting = isWaiting(order);
  const done = isDone(order);
  const icon = categories.find((c) => c.name === order.category)?.path ?? icons.tool;
  const client = order.clientName ?? 'Cliente';
  const place = waiting ? areaOf(order.address) || 'O endereço aparece quando você aceitar' : order.address;
  const review = order.reviewId ? reviewById(order.reviewId) : undefined;

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    onNotice('');
    try {
      await action();
    } catch (err) {
      onNotice(err instanceof OrderError ? err.message : 'Não foi possível salvar. Tente de novo.');
    } finally {
      setBusy(false);
      setConfirmRelease(false);
    }
  }

  const badge = waiting
    ? ({ label: order.workerId ? 'Escolheu você' : 'Aberto', tone: 'tape' } as const)
    : done
      ? ({ label: 'Concluído', tone: 'ok' } as const)
      : ({ label: order.step === IN_PROGRESS ? 'Em andamento' : order.step === ON_THE_WAY ? 'A caminho' : 'Aceito', tone: 'tape' } as const);

  return (
    <View style={[panel.box, { gap: 12 }]}>
      <View style={styles.top}>
        <View style={styles.icon}><Icon path={icon} size={24} /></View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={text.strong} numberOfLines={1}>{order.category}</Text>
          <Text style={text.muted} numberOfLines={1}>para {client}</Text>
        </View>
        <Badge label={badge.label} tone={badge.tone} />
      </View>

      {!!order.description && <Text style={text.body} numberOfLines={done ? 2 : undefined}>{order.description}</Text>}

      <View style={{ gap: 4 }}>
        <View style={styles.line}>
          <Icon path={icons.calendar} size={16} color={colors.muted} />
          <Text style={[text.muted, { flex: 1 }]}>{done && order.completedAt ? `Concluído em ${fmtDate(order.completedAt)}` : order.when}</Text>
        </View>
        {!done && (
          <View style={styles.line}>
            <Icon path={icons.pin} size={16} color={colors.muted} />
            <Text style={[text.muted, { flex: 1 }]}>{place}</Text>
          </View>
        )}
        {!waiting && order.price !== null && <Text style={text.muted}>Visita a partir de {brl(order.price)}</Text>}
      </View>

      {done && !!order.deliveryNote && (
        <View style={styles.section}>
          <Text style={text.label}>O que você fez</Text>
          <Text style={text.body}>{order.deliveryNote}</Text>
        </View>
      )}
      {done && (
        <View style={[styles.section, styles.top]}>
          <Text style={[text.muted, { flex: 1 }]}>{review ? `Nota de ${client}` : `${client} ainda não avaliou`}</Text>
          {review && <Stars value={review.rating} />}
        </View>
      )}

      {order.step === IN_PROGRESS && (
        <Field
          label="O que foi feito?"
          multiline
          value={note}
          onChangeText={setNote}
          placeholder="Ex.: troquei o sifão e testei, parou de vazar"
          maxLength={500}
          hint={note.trim().length < MIN_NOTE ? `Escreva pelo menos ${MIN_NOTE} caracteres. ${client} vai ler.` : `${client} vai ler.`}
        />
      )}

      {waiting && (
        <View style={styles.actions}>
          <Button label="Recusar" variant="secondary" disabled={busy} style={{ flex: 1 }} onPress={() => run(() => releaseJob(order.id))} />
          <Button label="Aceitar" icon={icons.check} disabled={busy} style={{ flex: 1.5 }} onPress={() => run(() => acceptJob(order.id))} />
        </View>
      )}

      {!waiting && order.step < IN_PROGRESS && (
        <>
          {confirmRelease && <Text style={text.muted}>O pedido volta aberto para outros profissionais e sai da sua lista.</Text>}
          <View style={styles.actions}>
            <Button
              label={confirmRelease ? 'Confirmar' : 'Desistir'}
              variant="secondary"
              disabled={busy}
              style={{ flex: 1 }}
              onPress={() => (confirmRelease ? run(() => releaseJob(order.id)) : setConfirmRelease(true))}
            />
            <Button
              label={order.step < ON_THE_WAY ? 'Estou a caminho' : 'Começar serviço'}
              disabled={busy}
              style={{ flex: 1.5 }}
              onPress={() => run(() => advanceJob(order.id))}
            />
          </View>
        </>
      )}

      {order.step === IN_PROGRESS && (
        <Button
          label="Concluir serviço"
          icon={icons.check}
          disabled={busy || note.trim().length < MIN_NOTE}
          onPress={() => run(() => completeJob(order.id, note))}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tapeSoft, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  section: { gap: 4, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  actions: { flexDirection: 'row', gap: 10 },
});
