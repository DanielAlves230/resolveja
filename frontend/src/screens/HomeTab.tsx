import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { km, searchCategories } from '../data';
import { Avatar, Field, Icon, icons, panel, Rating, SectionTitle, Tape, text, useAppWidth, usePage, useWide } from '../components';
import { useBooking } from '../store';
import { useAuth } from '../auth';
import { useLocal } from '../local';
import { colors, fonts, radius } from '../theme';
import type { RootNav, Tab } from '../navigation';
import { triageAvailable } from '../triage';
import { OrderCard } from './OrdersTab';
import { canAnalyze, TriageCard, useTriage } from './TriageCard';

export function HomeTab({ navigation, openTab }: { navigation: RootNav; openTab: (t: Tab) => void }) {
  const { setCategory, setProId, setDescription, address } = useBooking();
  const { user, signOut } = useAuth();
  const { allPros, statsFor, countByCategory, myOrders, myWork } = useLocal();
  const firstName = user?.name.split(' ')[0] ?? '';
  const [query, setQuery] = useState('');
  // Largura real da grade (medida na tela); antes da medida, uma estimativa pela tela.
  const appWidth = useAppWidth();
  const [gridWidth, setGridWidth] = useState(appWidth - 40);
  const wide = useWide();
  const page = usePage();
  const cols = gridWidth >= 900 ? 6 : gridWidth >= 600 ? 4 : 3;
  const tileWidth = Math.floor((gridWidth - (cols - 1) * 8) / cols);
  const proWidth = Math.floor((gridWidth - 4 * 12) / 5); // computador: cinco por linha
  // O pedido mais recente que ainda pede atenção: em andamento ou esperando avaliação.
  const pending = myOrders.find((o) => o.step < 4 || !o.reviewId);

  const nearby = useMemo(
    () =>
      allPros
        .filter((p) => p.availableToday && p.ownerId !== user?.id && (statsFor(p).rating ?? 0) >= 4.7)
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 10),
    [allPros, statsFor, user?.id],
  );
  const results = useMemo(() => searchCategories(query), [query]);
  const searching = query.trim().length > 0;

  const openCategory = (name: string) => {
    setCategory(name);
    navigation.navigate('Professionals');
  };

  // Triagem com IA: aparece quando a busca parece a descrição de um problema.
  const triage = useTriage(address);
  const showTriage = triageAvailable && (canAnalyze(query) || (triage.state.status !== 'idle' && triage.state.query === query.trim()));
  const analyze = () => { if (canAnalyze(query)) triage.analyze(query); };
  // O resumo da triagem já entra como descrição do pedido.
  const openTriagePro = (id: string, category: string, summary: string) => {
    setDescription(summary);
    setCategory(category);
    setProId(id);
    navigation.navigate('Profile');
  };
  const openTriageCategory = (category: string, summary: string) => {
    setDescription(summary);
    openCategory(category);
  };

  const search = (
    <Field
      icon={icons.search}
      accessibilityLabel="Buscar serviço"
      placeholder="Serviço ou problema, ex.: vazamento"
      value={query}
      onChangeText={setQuery}
      returnKeyType="search"
      onSubmitEditing={() => { if (triageAvailable) analyze(); }}
    />
  );
  const addressLine = (
    <View style={styles.address}>
      <Icon path={icons.pin} size={18} />
      <Text style={styles.addressText} numberOfLines={1}>{address}</Text>
    </View>
  );
  const nearbyCards = (
    <>
      {nearby.map((p) => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          accessibilityLabel={`${p.name}, ${p.category}, a ${km(p.distanceKm)}`}
          style={({ pressed }) => [styles.proCard, wide && { width: proWidth }, pressed && styles.tilePressed]}
          onPress={() => { setProId(p.id); setCategory(p.category); navigation.navigate('Profile'); }}
        >
          <Avatar initials={p.initials} color={p.color} size={44} photo={p.photos?.[0]} />
          <View style={{ gap: 2 }}>
            <Text style={text.strong} numberOfLines={1}>{p.name}</Text>
            <Text style={text.muted}>{p.category}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Rating value={statsFor(p).rating ?? 0} size={14} />
            <Text style={text.muted}>{km(p.distanceKm)}</Text>
          </View>
        </Pressable>
      ))}
    </>
  );
  const promo = (
    <Pressable
      accessibilityRole="button"
      onPress={() => openCategory('Diarista')}
      style={({ pressed }) => [styles.promo, wide && styles.promoWide, pressed && { backgroundColor: colors.inkPressed }]}
    >
      <Text style={styles.promoTitle}>20% de desconto na primeira diarista</Text>
      <Text style={styles.promoBody}>Para faxinas agendadas até domingo.</Text>
      <View style={styles.promoCta}>
        <Text style={styles.promoCtaText}>Ver diaristas</Text>
        <Icon path={icons.chevron} size={18} color={colors.tape} />
      </View>
    </Pressable>
  );
  const pendingOrder = pending && (
    <View style={[styles.section, wide && styles.side]}>
      <SectionTitle title="Seu pedido" aside={myOrders.length > 1 ? `${myOrders.length} no total` : undefined} />
      <OrderCard order={pending} navigation={navigation} compact />
    </View>
  );
  const invite = myWork.length === 0 && (
    <View style={[styles.section, wide && styles.side]}>
      <Pressable
        accessibilityRole="button"
        onPress={() => openTab('work')}
        style={({ pressed }) => [styles.invite, pressed && { backgroundColor: colors.tapeSoft }]}
      >
        <View style={styles.inviteIcon}><Icon path={icons.work} size={26} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={text.h2}>Você também presta serviço?</Text>
          <Text style={text.body}>Cadastre seu trabalho com fotos e apareça para clientes da região.</Text>
        </View>
        <Icon path={icons.chevron} size={20} />
      </Pressable>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.concrete }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        {wide ? (
          <View style={[styles.headerWide, page]}>
            <Text style={text.hero} accessibilityRole="header">O que precisa resolver hoje?</Text>
            {addressLine}
            {search}
          </View>
        ) : (
          <>
            <SafeAreaView edges={['top']} style={styles.header}>
              <View style={styles.topRow}>
                <Text style={styles.logo}>ResolveJá</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sair da conta"
                  onPress={signOut}
                  style={({ pressed }) => [styles.logout, pressed && { backgroundColor: 'rgba(20,32,74,0.1)' }]}
                >
                  <Icon path={icons.logout} size={18} />
                  <Text style={styles.logoutText}>Sair</Text>
                </Pressable>
              </View>

              <View style={{ gap: 2 }}>
                <Text style={styles.hello}>Olá, {firstName}</Text>
                <Text style={styles.question} accessibilityRole="header">O que precisa resolver hoje?</Text>
              </View>

              {addressLine}

              {search}
            </SafeAreaView>
            <Tape />
          </>
        )}

        {showTriage && (
          <View style={[styles.section, page]}>
            <TriageCard
              query={query}
              state={triage.state}
              onAnalyze={analyze}
              onOpenPro={openTriagePro}
              onOpenCategory={openTriageCategory}
            />
          </View>
        )}

        <View style={[styles.section, page]}>
          <SectionTitle
            title={searching ? 'Resultados' : 'Serviços'}
            aside={searching ? `${results.length} encontrado${results.length === 1 ? '' : 's'}` : `${allPros.length} profissionais na região`}
          />
          {results.length === 0 && (
            <View style={[panel.box, { gap: 4 }]}>
              <Text style={text.strong}>Nada encontrado para “{query.trim()}”</Text>
              <Text style={text.body}>Tente o nome do serviço, como “pintor”, ou o problema, como “tomada”.</Text>
            </View>
          )}
          <View style={styles.grid} onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}>
            {results.map(({ category: c, match }) => (
              <Pressable
                key={c.name}
                accessibilityRole="button"
                accessibilityLabel={`${c.name}, ${countByCategory(c.name)} profissionais`}
                style={({ pressed }) => [styles.tile, { width: tileWidth }, pressed && styles.tilePressed]}
                onPress={() => openCategory(c.name)}
              >
                <Icon path={c.path} size={28} />
                <View style={{ gap: 1 }}>
                  <Text style={[styles.tileName, { fontSize: tileWidth >= 104 ? 17 : 16 }]} numberOfLines={2}>{c.name}</Text>
                  <Text style={styles.tileMeta} numberOfLines={1}>{match ?? `${countByCategory(c.name)} profissionais`}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>

        {!searching && wide && (
          <>
            <View style={[styles.section, page]}>
              <SectionTitle title="Disponíveis hoje perto de você" />
              <View style={styles.grid12}>{nearbyCards}</View>
            </View>
            <View style={[styles.row, page]}>
              {pendingOrder}
              {promo}
              {!pending && invite}
            </View>
          </>
        )}
        {!searching && !wide && (
          <>
            {promo}

            <View style={[styles.section, { paddingHorizontal: 0 }]}>
              <View style={{ paddingHorizontal: 20 }}>
                <SectionTitle title="Disponíveis hoje perto de você" />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
                {nearbyCards}
              </ScrollView>
            </View>

            {pendingOrder}
            {invite}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.tape, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 18, gap: 16 },
  headerWide: { paddingTop: 36, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 20, marginTop: 30, marginBottom: 8 },
  side: { flex: 1, marginHorizontal: 0, marginTop: 0, paddingHorizontal: 0, paddingTop: 0 },
  promoWide: { flex: 1, marginHorizontal: 0, marginTop: 0 },
  grid12: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo: { fontFamily: fonts.display, fontSize: 26, color: colors.ink },
  logout: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12,
    borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.ink,
  },
  logoutText: { fontFamily: fonts.semi, fontSize: 14, color: colors.ink },
  hello: { fontFamily: fonts.medium, fontSize: 17, color: colors.ink },
  question: { fontFamily: fonts.display, fontSize: 38, lineHeight: 40, color: colors.ink },
  address: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -4 },
  addressText: { flex: 1, fontFamily: fonts.semi, fontSize: 15, color: colors.ink },
  section: { paddingHorizontal: 20, paddingTop: 26, gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    minHeight: 104, backgroundColor: colors.paper, borderRadius: radius.md,
    padding: 10, paddingTop: 12, justifyContent: 'space-between', gap: 10,
  },
  tilePressed: { backgroundColor: colors.tapeSoft },
  tileName: { fontFamily: fonts.title, fontSize: 18, lineHeight: 20, color: colors.ink },
  tileMeta: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  promo: { marginHorizontal: 20, marginTop: 26, backgroundColor: colors.ink, borderRadius: radius.lg, padding: 20, gap: 6 },
  promoTitle: { fontFamily: fonts.title, fontSize: 26, lineHeight: 28, color: colors.tape, maxWidth: 280 },
  promoBody: { fontFamily: fonts.regular, fontSize: 15, color: '#fff' },
  promoCta: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 6 },
  promoCtaText: { fontFamily: fonts.bold, fontSize: 15, color: colors.tape },
  proCard: { width: 168, backgroundColor: colors.paper, borderRadius: radius.lg, padding: 14, gap: 10 },
  invite: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: colors.ink, borderStyle: 'dashed', backgroundColor: colors.paper,
  },
  inviteIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.tape, alignItems: 'center', justifyContent: 'center' },
});
