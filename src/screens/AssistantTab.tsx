import React, { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar, Icon, icons, Rating, TabHeader, text } from '../components';
import { ApiError } from '../api';
import { useAuth } from '../auth';
import { sendChat, type ChatCard, type ChatMessage } from '../chat';
import { brl, km } from '../data';
import { useLocal } from '../local';
import { useBooking } from '../store';
import { colors, fonts, radius } from '../theme';
import type { RootNav } from '../navigation';

const suggestions = ['Minha pia está vazando', 'Quanto custa um eletricista?', 'Como acompanho meu pedido?'];

let nextId = 0;
const newId = () => `m${Date.now()}-${++nextId}`;

/**
 * Aba Assistente: chat com a IA do ResolveJá. Responde dúvidas sobre o app e,
 * quando o cliente conta um problema, mostra profissionais como cartões.
 * A conversa fica só na memória da tela; o backend não guarda nada.
 */
export function AssistantTab({ navigation }: { navigation: RootNav }) {
  const { user } = useAuth();
  const { setCategory, setProId, setDescription } = useBooking();
  const { proById } = useLocal();
  const firstName = user?.name.split(' ')[0] ?? '';
  const welcome: ChatMessage = {
    id: 'welcome',
    role: 'assistant',
    content: `Oi, ${firstName}. Me conta o que está acontecendo na sua casa, ou pergunte como o app funciona.`,
  };
  const [messages, setMessages] = useState<ChatMessage[]>([welcome]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const list = useRef<FlatList<ChatMessage>>(null);

  // Rola até o fim sempre que o conteúdo cresce (mensagem nova, "Digitando…", erro).
  // No navegador o scrollToEnd usa uma medida antiga; um deslocamento enorme é
  // limitado pelo próprio navegador ao fim real.
  const scrollToBottom = () => {
    if (Platform.OS === 'web') list.current?.scrollToOffset({ offset: 1e7, animated: true });
    else list.current?.scrollToEnd({ animated: true });
  };

  async function send(conversation: ChatMessage[]) {
    setSending(true);
    setError('');
    try {
      // A mensagem de boas-vindas é local: não vai para o backend.
      const res = await sendChat(conversation.filter((m) => m.id !== 'welcome'));
      setMessages([...conversation, { id: newId(), role: 'assistant', content: res.reply, cards: res.cards, source: res.meta.source }]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível responder agora. Tente de novo.');
    } finally {
      setSending(false);
    }
  }

  function submit(textToSend = draft) {
    const content = textToSend.trim();
    if (!content || sending) return;
    const next = [...messages, { id: newId(), role: 'user' as const, content }];
    setMessages(next);
    setDraft('');
    send(next);
  }

  function restart() {
    setMessages([welcome]);
    setError('');
    setDraft('');
  }

  /** Abre o perfil e já leva a última mensagem do cliente como descrição do pedido. */
  function openPro(card: ChatCard, before: number) {
    const lastUser = [...messages.slice(0, before)].reverse().find((m) => m.role === 'user');
    if (lastUser) setDescription(lastUser.content);
    const pro = proById(card.id);
    if (pro) setCategory(pro.category);
    setProId(card.id);
    navigation.navigate('Profile');
  }

  const canSend = draft.trim().length > 0 && !sending;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.concrete }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <TabHeader
        title="Assistente"
        subtitle="Tire dúvidas e ache quem resolve."
        right={
          messages.length > 1 ? (
            <Pressable accessibilityRole="button" onPress={restart} style={({ pressed }) => [styles.restart, pressed && { backgroundColor: 'rgba(20,32,74,0.1)' }]}>
              <Text style={styles.restartText}>Nova conversa</Text>
            </Pressable>
          ) : undefined
        }
      />

      <FlatList
        ref={list}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={scrollToBottom}
        renderItem={({ item, index }) => <Bubble message={item} onOpenPro={(card) => openPro(card, index)} />}
        ListFooterComponent={
          <View style={{ gap: 10, marginTop: messages.length > 1 ? 0 : 4 }}>
            {messages.length === 1 && !sending && (
              <View style={styles.chips}>
                {suggestions.map((s) => (
                  <Pressable key={s} accessibilityRole="button" onPress={() => submit(s)} style={({ pressed }) => [styles.chip, pressed && { backgroundColor: colors.tapeSoft }]}>
                    <Text style={styles.chipText}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {sending && (
              <View style={[styles.bubble, styles.bot, styles.typing]} accessibilityLiveRegion="polite">
                <ActivityIndicator size="small" color={colors.muted} />
                <Text style={text.muted}>Digitando…</Text>
              </View>
            )}
            {!!error && (
              <View style={styles.error} accessibilityRole="alert">
                <Text style={styles.errorText}>{error}</Text>
                <Pressable accessibilityRole="button" onPress={() => send(messages)} hitSlop={8}>
                  <Text style={styles.retry}>Tentar de novo</Text>
                </Pressable>
              </View>
            )}
          </View>
        }
      />

      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder="Escreva sua mensagem"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Mensagem para o assistente"
          maxLength={800}
          returnKeyType="send"
          onSubmitEditing={() => submit()}
          submitBehavior="submit"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar"
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={() => submit()}
          style={({ pressed }) => [styles.send, { opacity: canSend ? 1 : 0.38 }, pressed && { backgroundColor: colors.inkPressed }]}
        >
          <Icon path={icons.send} size={20} color={colors.tape} strokeWidth={2.2} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ message, onOpenPro }: { message: ChatMessage; onOpenPro: (card: ChatCard) => void }) {
  const { proById, statsFor } = useLocal();
  const mine = message.role === 'user';
  const cards = (message.cards ?? [])
    .map((c) => ({ card: c, pro: proById(c.id) }))
    .filter((c): c is { card: ChatCard; pro: NonNullable<typeof c.pro> } => !!c.pro);

  return (
    <View style={{ gap: 8, alignItems: mine ? 'flex-end' : 'flex-start' }}>
      <View style={[styles.bubble, mine ? styles.me : styles.bot]}>
        <Text style={[styles.msg, mine && { color: '#fff' }]} selectable>{message.content}</Text>
      </View>
      {cards.map(({ card, pro }) => {
        const rating = statsFor(pro).rating;
        return (
          <Pressable
            key={card.id}
            accessibilityRole="button"
            accessibilityLabel={`${pro.name}, ${pro.category}. ${card.reason}. A partir de ${brl(pro.price)}`}
            onPress={() => onOpenPro(card)}
            style={({ pressed }) => [styles.card, pressed && { backgroundColor: colors.tapeSoft }]}
          >
            <Avatar initials={pro.initials} color={pro.color} size={40} photo={pro.photos?.[0]} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={text.strong} numberOfLines={1}>{pro.name}</Text>
              <Text style={text.muted} numberOfLines={2}>{card.reason || `${pro.category}, ${pro.specialty}`}</Text>
              <View style={styles.meta}>
                {rating !== null && <Rating value={rating} size={13} />}
                <Text style={text.muted}>{km(pro.distanceKm)} · a partir de {brl(pro.price)}</Text>
              </View>
            </View>
            <Icon path={icons.chevron} size={18} color={colors.muted} />
          </Pressable>
        );
      })}
      {message.source === 'regras' && <Text style={[text.muted, { fontSize: 12 }]}>Resposta simples: o assistente com IA está fora do ar.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  restart: { minHeight: 40, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.ink, justifyContent: 'center' },
  restartText: { fontFamily: fonts.semi, fontSize: 14, color: colors.ink },
  bubble: { maxWidth: '86%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.lg },
  me: { backgroundColor: colors.ink, borderBottomRightRadius: 6 },
  bot: { backgroundColor: colors.paper, borderBottomLeftRadius: 6 },
  msg: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: colors.ink },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  card: {
    width: '86%', flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10,
    backgroundColor: colors.paper, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line,
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.paper },
  chipText: { fontFamily: fonts.semi, fontSize: 14, color: colors.ink },
  error: { backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: 12, gap: 6 },
  errorText: { fontFamily: fonts.semi, fontSize: 15, color: colors.danger },
  retry: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink, textDecorationLine: 'underline' },
  composer: {
    flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, paddingHorizontal: 12,
    backgroundColor: colors.paper, borderTopWidth: 1, borderTopColor: colors.line,
  },
  input: {
    flex: 1, minHeight: 46, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 16,
    fontFamily: fonts.regular, fontSize: 16, color: colors.ink, backgroundColor: colors.concrete, outlineWidth: 0,
  },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
});
