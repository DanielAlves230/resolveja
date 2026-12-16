import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar, Icon, icons, Rating, TabHeader, text, usePage, useWide } from '../components';
import { ApiError } from '../api';
import { useAuth } from '../auth';
import { sendChat } from '../chat';
import { upToLastQuestion, type ChatCard, type ChatMessage, type Conversation } from '../conversations';
import { brl, fmtDate, km } from '../data';
import { useLocal } from '../local';
import { useConversations } from '../useConversations';
import { useBooking } from '../store';
import { colors, fonts, radius } from '../theme';
import type { RootNav } from '../navigation';

const suggestions = ['Minha pia está vazando', 'Quanto custa um eletricista?', 'Como acompanho meu pedido?'];

let nextId = 0;
const newId = () => `m${Date.now()}-${++nextId}`;

/**
 * Aba Assistente: chat com a IA do ResolveJá. Responde dúvidas sobre o app e,
 * quando o cliente conta um problema, mostra profissionais como cartões.
 * As conversas ficam salvas no aparelho e aparecem na tela inicial da aba; o backend não guarda nada.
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
  const { conversations, save, remove } = useConversations(user?.id);
  const [conversationId, setConversationId] = useState(newId);
  const [messages, setMessages] = useState<ChatMessage[]>([welcome]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [stopped, setStopped] = useState(false);
  const list = useRef<FlatList<ChatMessage>>(null);
  /** O pedido em andamento. Trocar ou parar a conversa cancela; a resposta atrasada é ignorada. */
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  // Rola até o fim sempre que o conteúdo cresce (mensagem nova, "Digitando…", erro).
  // No navegador o scrollToEnd usa uma medida antiga; um deslocamento enorme é
  // limitado pelo próprio navegador ao fim real.
  const scrollToBottom = () => {
    if (messages.length === 1) return; // tela inicial: começa do topo, com as conversas anteriores abaixo
    if (Platform.OS === 'web') list.current?.scrollToOffset({ offset: 1e7, animated: true });
    else list.current?.scrollToEnd({ animated: true });
  };

  /** Responde à última pergunta. A resposta antiga, se houver, só sai quando a nova chega. */
  async function answer(current: ChatMessage[], previousReply?: string) {
    const conversation = upToLastQuestion(current);
    const ctrl = new AbortController();
    pending.current = ctrl;
    setSending(true);
    setError('');
    setStopped(false);
    try {
      // A mensagem de boas-vindas é local: não vai para o backend.
      const res = await sendChat(conversation.filter((m) => m.id !== 'welcome'), { signal: ctrl.signal, previousReply });
      if (ctrl.signal.aborted) return;
      const next: ChatMessage[] = [...conversation, { id: newId(), role: 'assistant', content: res.reply, cards: res.cards, source: res.meta.source }];
      setMessages(next);
      save(conversationId, next);
    } catch (err) {
      if (ctrl.signal.aborted) return;
      setError(err instanceof ApiError ? err.message : 'Não foi possível responder agora. Tente de novo.');
    } finally {
      if (pending.current === ctrl) {
        pending.current = null;
        setSending(false);
      }
    }
  }

  function cancelPending() {
    pending.current?.abort();
    pending.current = null;
    setSending(false);
  }

  function stop() {
    cancelPending();
    // Parar uma "outra resposta" só mantém a que já estava na tela.
    setStopped(messages[messages.length - 1].role === 'user');
  }

  function submit(textToSend = draft) {
    const content = textToSend.trim();
    if (!content || sending) return;
    const next = [...messages, { id: newId(), role: 'user' as const, content }];
    setMessages(next);
    setDraft('');
    save(conversationId, next);
    answer(next);
  }

  function open(id: string, saved: ChatMessage[]) {
    cancelPending();
    setConversationId(id);
    setMessages(saved);
    setError('');
    setStopped(false);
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

  const wide = useWide();
  const page = usePage();
  const history = conversations.map((c) => (
    <HistoryRow key={c.id} conversation={c} current={c.id === conversationId} onOpen={() => open(c.id, c.messages)} onRemove={() => remove(c.id)} />
  ));
  const canSend = draft.trim().length > 0 && !sending;
  const last = messages[messages.length - 1];
  /** Tenta de novo ou pede outra resposta; a atual, se veio da IA, vai junto para ela não repetir. */
  const redo = () => answer(messages, last.source === 'ia' ? last.content : undefined);
  const canRedo = last.role === 'assistant' && last.id !== 'welcome' && !sending && !error && !stopped;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.concrete }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <TabHeader
        title="Assistente"
        subtitle="Tire dúvidas e ache quem resolve."
        right={
          messages.length > 1 ? (
            <Pressable accessibilityRole="button" onPress={() => open(newId(), [welcome])} style={({ pressed }) => [styles.restart, pressed && { backgroundColor: 'rgba(20,32,74,0.1)' }]}>
              <Text style={styles.restartText}>Nova conversa</Text>
            </Pressable>
          ) : undefined
        }
      />

      <View style={[{ flex: 1 }, wide && styles.columns, page]}>
        <View style={{ flex: 1 }}>
          <FlatList
            ref={list}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={wide ? { paddingVertical: 20, paddingRight: 8, gap: 12 } : { padding: 16, gap: 10 }}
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
                {!wide && messages.length === 1 && !sending && conversations.length > 0 && (
                  <View style={styles.history}>
                    <Text style={text.h2} accessibilityRole="header">Conversas anteriores</Text>
                    {history}
                  </View>
                )}
                {canRedo && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={redo}
                    style={({ pressed }) => [styles.redo, pressed && { backgroundColor: colors.tapeSoft }]}
                  >
                    <Icon path={icons.refresh} size={16} color={colors.body} />
                    <Text style={styles.redoText}>{last.source === 'ia' ? 'Outra resposta' : 'Tentar com a IA'}</Text>
                  </Pressable>
                )}
                {stopped && (
                  <View style={styles.stopped} accessibilityLiveRegion="polite">
                    <Text style={text.body}>Você parou a resposta.</Text>
                    <Pressable accessibilityRole="button" onPress={redo} hitSlop={8}>
                      <Text style={styles.retry}>Responder agora</Text>
                    </Pressable>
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
                    <Pressable accessibilityRole="button" onPress={redo} hitSlop={8}>
                      <Text style={styles.retry}>Tentar de novo</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            }
          />

          <View style={[styles.composer, wide && styles.composerWide]}>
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
              accessibilityLabel={sending ? 'Parar resposta' : 'Enviar'}
              accessibilityState={{ disabled: !sending && !canSend }}
              disabled={!sending && !canSend}
              onPress={() => (sending ? stop() : submit())}
              style={({ pressed }) => [styles.send, { opacity: sending || canSend ? 1 : 0.38 }, pressed && { backgroundColor: colors.inkPressed }]}
            >
              <Icon path={sending ? icons.stop : icons.send} size={20} color={colors.tape} fill={sending ? colors.tape : 'none'} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>

        {wide && (
          <View style={styles.aside}>
            <Text style={text.h2} accessibilityRole="header">Suas conversas</Text>
            {history.length === 0 && <Text style={text.body}>As conversas ficam salvas aqui para você continuar depois.</Text>}
            <ScrollView contentContainerStyle={{ gap: 8, paddingBottom: 20 }}>{history}</ScrollView>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

/** Uma conversa salva. A lixeira pede confirmação no próprio lugar. */
function HistoryRow({
  conversation, current, onOpen, onRemove,
}: { conversation: Conversation; current: boolean; onOpen: () => void; onRemove: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <View style={[styles.historyRow, current && styles.historyCurrent]}>
      <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.historyOpen, pressed && { opacity: 0.6 }]}>
        <Text style={text.strong} numberOfLines={1}>{conversation.title}</Text>
        <Text style={text.muted} numberOfLines={1}>
          {fmtDate(conversation.updatedAt)}: {conversation.messages[conversation.messages.length - 1].content}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={confirming ? `Confirmar: apagar ${conversation.title}` : `Apagar ${conversation.title}`}
        onPress={() => (confirming ? onRemove() : setConfirming(true))}
        style={({ pressed }) => [styles.historyRemove, pressed && { backgroundColor: colors.dangerSoft }]}
      >
        {confirming ? <Text style={styles.confirm}>Apagar?</Text> : <Icon path={icons.trash} size={20} color={colors.muted} />}
      </Pressable>
    </View>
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
  history: { gap: 8, marginTop: 18 },
  historyRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.paper, borderRadius: radius.md },
  historyCurrent: { backgroundColor: colors.tapeSoft },
  historyOpen: { flex: 1, paddingLeft: 14, paddingVertical: 10, gap: 2 },
  historyRemove: { minWidth: 48, minHeight: 48, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  confirm: { fontFamily: fonts.bold, fontSize: 14, color: colors.danger },
  redo: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 40, paddingHorizontal: 12, borderRadius: radius.pill },
  redoText: { fontFamily: fonts.semi, fontSize: 14, color: colors.body },
  stopped: { backgroundColor: colors.paper, borderRadius: radius.md, padding: 12, gap: 6 },
  error: { backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: 12, gap: 6 },
  errorText: { fontFamily: fonts.semi, fontSize: 15, color: colors.danger },
  retry: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink, textDecorationLine: 'underline' },
  composer: {
    flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, paddingHorizontal: 12,
    backgroundColor: colors.paper, borderTopWidth: 1, borderTopColor: colors.line,
  },
  // No computador: conversa à esquerda, conversas salvas à direita.
  columns: { flexDirection: 'row', gap: 40 },
  aside: { width: 300, gap: 12, paddingTop: 20 },
  composerWide: { backgroundColor: 'transparent', borderTopWidth: 0, paddingHorizontal: 0, paddingBottom: 24 },
  input: {
    flex: 1, minHeight: 46, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 16,
    fontFamily: fonts.regular, fontSize: 16, color: colors.ink, backgroundColor: colors.concrete, outlineWidth: 0,
  },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
});
