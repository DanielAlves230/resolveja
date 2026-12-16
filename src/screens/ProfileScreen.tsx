import React from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar, Badge, Button, Footer, Icon, icons, panel, Stars, text, usePage, useWide } from '../components';
import { brl, fmtDate, fmtRating, km } from '../data';
import { useAuth } from '../auth';
import { useLocal } from '../local';
import { useBooking } from '../store';
import { colors, fonts, radius } from '../theme';
import type { ScreenProps } from '../navigation';

export default function ProfileScreen({ navigation }: ScreenProps<'Profile'>) {
  const { pro } = useBooking();
  const { user } = useAuth();
  const { statsFor, reviewsFor } = useLocal();
  const st = statsFor(pro);
  const wide = useWide();
  const page = usePage();
  const mine = !!user && pro.ownerId === user.id;
  const photos = pro.photos ?? [];

  // Avaliações feitas neste aparelho primeiro, depois as que já vinham no perfil.
  const reviews = [
    ...reviewsFor(pro.id).map((r) => ({ key: r.id, author: r.author, rating: r.rating, text: r.text, date: fmtDate(r.createdAt) })),
    ...pro.reviews.map((r) => ({ key: r.author, author: r.author, rating: 5, text: r.text, date: '' })),
  ];

  const stats: { value: string; label: string; star?: boolean }[] = [
    st.rating === null
      ? { value: 'Novo', label: 'sem avaliações' }
      : { value: fmtRating(st.rating), label: 'nota média', star: true },
    { value: String(st.jobs), label: st.jobs === 1 ? 'serviço feito' : 'serviços feitos' },
    { value: String(pro.years), label: pro.years === 1 ? 'ano de ofício' : 'anos de ofício' },
  ];

  const notice = mine && (
    <View style={styles.mine}>
      <Icon path={icons.eye} size={18} />
      <Text style={[text.body, { flex: 1, color: colors.ink }]}>É assim que os clientes veem o seu perfil.</Text>
    </View>
  );
  const head = (
    <View style={styles.head}>
      <Avatar initials={pro.initials} color={pro.color} size={80} photo={photos[0]} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={text.title} accessibilityRole="header">{pro.name}</Text>
        <Text style={text.body}>{pro.category}</Text>
        <View style={styles.place}>
          <Icon path={icons.pin} size={16} color={colors.muted} />
          <Text style={text.muted}>{pro.neighborhood}, a {km(pro.distanceKm)}</Text>
        </View>
      </View>
    </View>
  );
  const price = (
    <View style={styles.priceRow}>
      <Text style={text.body}>Visita a partir de</Text>
      <Text style={styles.price}>{brl(pro.price)}</Text>
      {pro.availableToday && <View style={{ marginLeft: 'auto' }}><Badge label="Disponível hoje" /></View>}
    </View>
  );
  const numbers = (
    <View style={[panel.box, styles.stats, wide && { paddingVertical: 0, paddingHorizontal: 0 }]}>
      {stats.map((s, i) => (
        <React.Fragment key={s.label}>
          {i > 0 && <View style={styles.divider} />}
          <View style={styles.stat}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {s.star && <Icon path={icons.star} size={20} color="#D69E00" fill={colors.tape} strokeWidth={1.4} />}
              <Text style={styles.statValue}>{s.value}</Text>
            </View>
            <Text style={text.muted}>{s.label}</Text>
          </View>
        </React.Fragment>
      ))}
    </View>
  );
  const specialty = (
    <View style={{ gap: 8 }}>
      <Text style={text.h2}>Especialidade</Text>
      <View style={styles.tag}><Text style={styles.tagText}>{pro.specialty}</Text></View>
    </View>
  );
  const about = (
    <>
      {photos.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={text.h2}>Trabalhos feitos</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
            {photos.map((uri) => <Image key={uri} source={{ uri }} style={styles.photo} accessibilityLabel="Foto de um trabalho feito" />)}
          </ScrollView>
        </View>
      )}

      <View style={{ gap: 6 }}>
        <Text style={text.h2}>Sobre</Text>
        <Text style={text.body}>{pro.about}</Text>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={text.h2}>O que dizem os clientes</Text>
        {reviews.length === 0 ? (
          <View style={[panel.box, { gap: 4 }]}>
            <Text style={text.strong}>Ainda sem avaliações</Text>
            <Text style={text.body}>
              {mine ? 'Quando um cliente avaliar seu serviço, a nota aparece aqui.' : 'Contrate e seja a primeira pessoa a avaliar.'}
            </Text>
          </View>
        ) : (
          <View style={[panel.box, { paddingVertical: 4 }]}>
            {reviews.map((r, i) => (
              <View key={r.key} style={[styles.review, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text style={text.strong}>
                    {r.author}
                    {!!r.date && <Text style={text.muted}>  {r.date}</Text>}
                  </Text>
                  <Stars value={r.rating} />
                </View>
                {!!r.text && <Text style={text.body}>{r.text}</Text>}
              </View>
            ))}
          </View>
        )}
      </View>
    </>
  );
  const fill = wide ? undefined : { flex: 1 };
  const actions = mine ? (
      <Button label="Editar meu serviço" icon={icons.edit} style={fill} onPress={() => navigation.navigate('WorkForm', { id: pro.id })} />
    ) : (
      <>
        <Button label="Pedir orçamento" variant="secondary" style={fill} onPress={() => navigation.navigate('Request')} />
        <Button label="Contratar" style={fill} onPress={() => navigation.navigate('Request')} />
      </>
    );

  // No computador, preço e botões ficam num cartão ao lado do texto.
  if (wide) {
    return (
      <ScrollView style={{ backgroundColor: colors.concrete }} contentContainerStyle={[styles.columns, page]}>
        <View style={{ flex: 1, gap: 24 }}>
          {notice}
          {head}
          {about}
        </View>
        <View style={[panel.box, styles.aside]}>
          {price}
          {numbers}
          {specialty}
          <View style={{ gap: 10 }}>{actions}</View>
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.concrete }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 20 }}>
        {notice}
        {head}
        {price}
        {numbers}
        {specialty}
        {about}
      </ScrollView>
      <Footer>{actions}</Footer>
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 40, paddingTop: 8, paddingBottom: 40 },
  aside: { width: 340, padding: 24, gap: 20 },
  mine: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.tapeSoft,
    borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  price: { fontFamily: fonts.title, fontSize: 24, color: colors.ink },
  stats: { flexDirection: 'row', paddingVertical: 14, paddingHorizontal: 8 },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: fonts.title, fontSize: 28, lineHeight: 30, color: colors.ink },
  divider: { width: 1, backgroundColor: colors.line, marginVertical: 4 },
  photo: { width: 200, height: 150, borderRadius: radius.md, backgroundColor: colors.line },
  tag: { alignSelf: 'flex-start', backgroundColor: colors.tapeSoft, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6 },
  tagText: { fontFamily: fonts.semi, fontSize: 15, color: colors.ink },
  review: { paddingVertical: 12, gap: 4 },
});
