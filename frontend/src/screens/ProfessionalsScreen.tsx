import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar, Badge, Field, Icon, icons, panel, Rating, Segmented, text, Toggle, usePage, useWide } from '../components';
import { brl, km, norm, Professional } from '../data';
import { useAuth } from '../auth';
import { useLocal } from '../local';
import { useBooking } from '../store';
import { colors, fonts, PAGE_WIDTH, radius } from '../theme';
import type { ScreenProps } from '../navigation';

type Sort = 'rating' | 'price' | 'distance';

const sortOptions: { value: Sort; label: string }[] = [
  { value: 'rating', label: 'Melhor nota' },
  { value: 'price', label: 'Menor preço' },
  { value: 'distance', label: 'Mais perto' },
];

export default function ProfessionalsScreen({ navigation }: ScreenProps<'Professionals'>) {
  const { category, setProId, startOpenRequest } = useBooking();
  const { user } = useAuth();
  const { allPros, statsFor, workersIn } = useLocal();
  const [sort, setSort] = useState<Sort>('rating');
  const [query, setQuery] = useState('');
  const [todayOnly, setTodayOnly] = useState(false);

  const list = useMemo(() => {
    const q = norm(query);
    // Perfis novos (sem nota ainda) vêm primeiro em "Melhor nota", com o selo "Novo no app".
    const rating = (p: Professional) => statsFor(p).rating ?? 6;
    const l = allPros.filter(
      (p) =>
        p.category === category &&
        (!todayOnly || p.availableToday) &&
        (!q || norm(p.name).includes(q) || norm(p.specialty).includes(q) || norm(p.neighborhood).includes(q)),
    );
    if (sort === 'price') l.sort((a, b) => a.price - b.price);
    else if (sort === 'distance') l.sort((a, b) => a.distanceKm - b.distanceKm);
    else l.sort((a, b) => rating(b) - rating(a) || b.jobs - a.jobs);
    return l;
  }, [category, sort, query, todayOnly, allPros, statsFor]);

  // O pedido aberto só aparece se houver alguém com conta que possa aceitar.
  const workers = workersIn(category);
  const wide = useWide();
  const page = usePage();

  const header = (
    <View style={{ gap: 14, paddingBottom: 6 }}>
      <View style={{ gap: 2 }}>
        <Text style={text.display} accessibilityRole="header">{category}</Text>
        <Text style={text.body}>
          {list.length} {list.length === 1 ? 'profissional' : 'profissionais'} na sua região
        </Text>
      </View>
      {workers > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={() => { startOpenRequest(); navigation.navigate('Request'); }}
          style={({ pressed }) => [styles.open, pressed && { backgroundColor: colors.tapeSoft }]}
        >
          <View style={styles.openIcon}><Icon path={icons.send} size={22} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={text.strong}>Publicar um pedido aberto</Text>
            <Text style={text.muted}>
              {workers === 1 ? '1 profissional com conta recebe' : `${workers} profissionais com conta recebem`} o pedido. Quem aceitar primeiro atende.
            </Text>
          </View>
          <Icon path={icons.chevron} size={18} color={colors.muted} />
        </Pressable>
      )}
      <Field
        icon={icons.search}
        accessibilityLabel="Buscar profissional"
        placeholder="Nome, especialidade ou bairro"
        value={query}
        onChangeText={setQuery}
      />
      <Segmented label="Ordenar por" options={sortOptions} value={sort} onChange={setSort} />
      <Toggle label="Só quem está disponível hoje" value={todayOnly} onChange={setTodayOnly} />
    </View>
  );

  const renderItem = ({ item: p }: { item: Professional }) => {
    const st = statsFor(p);
    const mine = !!user && p.ownerId === user.id;
    return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${p.name}, ${p.specialty}, ${st.rating === null ? 'novo no app' : `nota ${st.rating.toFixed(1)}`}, a partir de ${brl(p.price)}`}
      onPress={() => { setProId(p.id); navigation.navigate('Profile'); }}
      style={({ pressed }) => [panel.box, styles.row, wide && styles.half, pressed && { backgroundColor: colors.tapeSoft }]}
    >
      <Avatar initials={p.initials} color={p.color} size={52} photo={p.photos?.[0]} />
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ gap: 1 }}>
          <Text style={styles.name} numberOfLines={1}>{p.name}</Text>
          <Text style={text.muted} numberOfLines={1}>{p.specialty}, {p.neighborhood}</Text>
        </View>
        <View style={styles.meta}>
          {st.rating === null ? <Badge label="Novo no app" tone="tape" /> : <Rating value={st.rating} size={14} />}
          {st.jobs > 0 && <Text style={text.muted}>{st.jobs} {st.jobs === 1 ? 'serviço' : 'serviços'}</Text>}
          <Text style={text.muted}>{km(p.distanceKm)}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {mine && <Badge label="Seu perfil" tone="tape" />}
          {p.availableToday && <Badge label="Disponível hoje" />}
        </View>
      </View>
      <View style={styles.price}>
        <Text style={styles.priceFrom}>a partir de</Text>
        <Text style={styles.priceValue}>{brl(p.price)}</Text>
      </View>
    </Pressable>
    );
  };

  return (
    <FlatList
      style={{ backgroundColor: colors.concrete }}
      contentContainerStyle={[{ padding: 20, paddingTop: 8, gap: 10 }, page]}
      key={wide ? 'duas-colunas' : 'uma-coluna'} // o FlatList não troca de colunas sem remontar
      numColumns={wide ? 2 : 1}
      columnWrapperStyle={wide ? { gap: 12 } : undefined}
      data={list}
      keyExtractor={(p) => p.id}
      renderItem={renderItem}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <View style={[panel.box, { gap: 4 }]}>
          <Text style={text.strong}>Ninguém com esses filtros</Text>
          <Text style={text.body}>Limpe a busca ou desmarque “disponível hoje” para ver mais profissionais.</Text>
        </View>
      }
      keyboardShouldPersistTaps="handled"
      initialNumToRender={8}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  half: { flex: 1, maxWidth: (PAGE_WIDTH - 80 - 12) / 2 },
  name: { fontFamily: fonts.semi, fontSize: 16, color: colors.ink },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  price: { alignItems: 'flex-end', paddingLeft: 4 },
  priceFrom: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  open: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.paper,
  },
  openIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tape, alignItems: 'center', justifyContent: 'center' },
  priceValue: { fontFamily: fonts.title, fontSize: 24, lineHeight: 26, color: colors.ink },
});
