import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar, Button, Icon, icons, panel, Rating, text } from '../components';
import { brl, categories, km } from '../data';
import { useLocal } from '../local';
import { ApiError } from '../api';
import { requestTriage, urgencyLabel, type TriageResponse, type Urgency } from '../triage';
import { colors, fonts, radius } from '../theme';

/** Brilho de "inteligência": o mesmo desenho da categoria Diarista. */
const sparkle = 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z';

type State =
  | { status: 'idle' }
  | { status: 'loading'; query: string }
  | { status: 'error'; query: string; message: string }
  | { status: 'done'; query: string; res: TriageResponse };

/** Estado da triagem na tela Início. Ignora respostas que chegam depois de uma análise mais nova. */
export function useTriage(address: string) {
  const [state, setState] = useState<State>({ status: 'idle' });
  const latest = useRef(0);

  const analyze = useCallback(
    async (raw: string) => {
      const query = raw.trim();
      const id = ++latest.current;
      setState({ status: 'loading', query });
      try {
        const res = await requestTriage(query, address);
        if (id === latest.current) setState({ status: 'done', query, res });
      } catch (err) {
        const message = err instanceof ApiError ? err.message : 'Não foi possível analisar agora. Tente de novo.';
        if (id === latest.current) setState({ status: 'error', query, message });
      }
    },
    [address],
  );

  return { state, analyze };
}

/** Uma descrição já dá para analisar a partir de duas palavras. */
export const canAnalyze = (query: string) => query.trim().split(/\s+/).length >= 2 && query.trim().length >= 8;

const urgencyTone: Record<Urgency, { bg: string; fg: string }> = {
  emergencia: { bg: colors.danger, fg: '#fff' },
  alta: { bg: colors.tape, fg: colors.ink },
  media: { bg: colors.okSoft, fg: colors.ok },
  baixa: { bg: colors.okSoft, fg: colors.ok },
};

type Props = {
  query: string;
  state: State;
  onAnalyze: () => void;
  onOpenPro: (id: string, category: string, summary: string) => void;
  onOpenCategory: (category: string, summary: string) => void;
};

export function TriageCard({ query, state, onAnalyze, onOpenPro, onOpenCategory }: Props) {
  const { proById, statsFor } = useLocal();
  // Um resultado só vale para o texto que foi analisado; mudou o texto, volta ao convite.
  const current = state.status !== 'idle' && state.query === query.trim() ? state : null;

  if (!current) {
    return (
      <View style={[panel.box, styles.invite]}>
        <View style={styles.inviteHead}>
          <View style={styles.sparkle}><Icon path={sparkle} size={20} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={text.strong}>Não sabe quem chamar?</Text>
            <Text style={text.body}>A triagem com IA lê o seu problema e indica o serviço, a urgência e quem pode resolver.</Text>
          </View>
        </View>
        <Button label="Analisar meu problema" icon={sparkle} onPress={onAnalyze} />
      </View>
    );
  }

  if (current.status === 'loading') {
    return (
      <View style={[panel.box, styles.row]} accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.ink} />
        <View style={{ flex: 1 }}>
          <Text style={text.strong}>Analisando o problema…</Text>
          <Text style={text.muted}>Leva alguns segundos.</Text>
        </View>
      </View>
    );
  }

  if (current.status === 'error') {
    return (
      <View style={[panel.box, { gap: 12 }]}>
        <Text style={styles.error} accessibilityRole="alert">{current.message}</Text>
        <Button label="Tentar de novo" variant="secondary" onPress={onAnalyze} />
      </View>
    );
  }

  const { triage, meta } = current.res;
  const tone = urgencyTone[triage.urgency];
  const category = triage.category ? categories.find((c) => c.name === triage.category) : undefined;
  const pros = triage.professionals
    .map((r) => ({ ...r, pro: proById(r.id) }))
    .filter((r): r is typeof r & { pro: NonNullable<typeof r.pro> } => !!r.pro);

  return (
    <View style={[panel.box, { gap: 14 }]} accessibilityLabel="Resultado da triagem">
      <View style={styles.headRow}>
        <View style={styles.row}>
          <Icon path={sparkle} size={16} color={colors.muted} />
          <Text style={styles.kicker}>TRIAGEM</Text>
        </View>
        {!triage.outOfScope && (
          <View style={[styles.urgency, { backgroundColor: tone.bg }]}>
            <Text style={[styles.urgencyText, { color: tone.fg }]}>{urgencyLabel[triage.urgency]}</Text>
          </View>
        )}
      </View>

      {triage.outOfScope || !category ? (
        <View style={{ gap: 4 }}>
          <Text style={text.strong}>{triage.summary}</Text>
          <Text style={text.muted}>Escolha um serviço abaixo ou descreva um problema da casa.</Text>
        </View>
      ) : (
        <>
          <View style={styles.row}>
            <Icon path={category.path} size={30} />
            <Text style={text.title}>{category.name}</Text>
          </View>

          {!!triage.safetyTip && (
            <View style={[styles.tip, triage.urgency === 'emergencia' && { backgroundColor: colors.dangerSoft }]} accessibilityRole="alert">
              <Text style={styles.tipTitle}>Enquanto isso</Text>
              <Text style={text.body}>{triage.safetyTip}</Text>
            </View>
          )}

          <View style={{ gap: 4 }}>
            <Text style={text.label}>Para o profissional</Text>
            <Text style={text.body}>“{triage.summary}”</Text>
            <Text style={text.muted}>Esse texto já vai preenchido no pedido; dá para editar.</Text>
          </View>

          {pros.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={text.label}>Indicados para você</Text>
              {pros.map(({ id, reason, pro }) => {
                const rating = statsFor(pro).rating;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityLabel={`${pro.name}. ${reason}. A partir de ${brl(pro.price)}`}
                    onPress={() => onOpenPro(id, category.name, triage.summary)}
                    style={({ pressed }) => [styles.pro, pressed && { backgroundColor: colors.tapeSoft }]}
                  >
                    <Avatar initials={pro.initials} color={pro.color} size={44} photo={pro.photos?.[0]} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={text.strong} numberOfLines={1}>{pro.name}</Text>
                      <Text style={text.muted} numberOfLines={2}>{reason}</Text>
                      <View style={styles.row}>
                        {rating !== null && <Rating value={rating} size={13} />}
                        <Text style={text.muted}>{km(pro.distanceKm)} · a partir de {brl(pro.price)}</Text>
                      </View>
                    </View>
                    <Icon path={icons.chevron} size={18} color={colors.muted} />
                  </Pressable>
                );
              })}
            </View>
          )}

          <Button label={`Ver todos: ${category.name}`} variant="secondary" onPress={() => onOpenCategory(category.name, triage.summary)} />
        </>
      )}

      <Text style={text.muted}>
        {meta.source === 'ia'
          ? `Analisado por IA (${meta.model}). Confira as informações antes de contratar.`
          : 'Triagem simples por palavras-chave: a IA não está disponível agora.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  invite: { gap: 14, borderWidth: 1.5, borderColor: colors.ink },
  inviteHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  sparkle: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.tape, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  kicker: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, color: colors.muted },
  urgency: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  urgencyText: { fontFamily: fonts.bold, fontSize: 13 },
  tip: { backgroundColor: colors.tapeSoft, borderRadius: radius.md, padding: 12, gap: 2 },
  tipTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  pro: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.line,
  },
  error: {
    fontFamily: fonts.semi, fontSize: 15, color: colors.danger, backgroundColor: colors.dangerSoft,
    padding: 12, borderRadius: radius.md, overflow: 'hidden',
  },
});
