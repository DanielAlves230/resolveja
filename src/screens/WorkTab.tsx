import React from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar, Badge, Button, Icon, icons, panel, Rating, Stars, TabHeader, text } from '../components';
import { brl, fmtDate } from '../data';
import { useLocal } from '../local';
import { useBooking } from '../store';
import { colors, fonts, radius } from '../theme';
import type { RootNav } from '../navigation';

const howTo = [
  'Escolha o serviço que você faz e sua especialidade.',
  'Conte sua experiência e quanto cobra pela visita.',
  'Adicione fotos de trabalhos que você já fez.',
];

export function WorkTab({ navigation }: { navigation: RootNav }) {
  const { myWork, statsFor, reviewsFor } = useLocal();
  const { setProId, setCategory } = useBooking();

  return (
    <View style={{ flex: 1, backgroundColor: colors.concrete }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <TabHeader
          title="Meu trabalho"
          subtitle={myWork.length ? 'Seu perfil aparece na busca para quem usa este aparelho.' : 'Mostre o que você faz e receba pedidos.'}
        />

        <View style={styles.body}>
          {myWork.length === 0 && (
            <View style={[panel.box, { gap: 16 }]}>
              <Text style={text.title}>Cadastre seu serviço</Text>
              <View style={{ gap: 12 }}>
                {howTo.map((t, i) => (
                  <View key={t} style={styles.step}>
                    <View style={styles.stepNum}><Text style={styles.stepNumText}>{i + 1}</Text></View>
                    <Text style={[text.body, { flex: 1 }]}>{t}</Text>
                  </View>
                ))}
              </View>
              <Text style={text.muted}>Fica tudo salvo neste aparelho. Você pode editar ou excluir quando quiser.</Text>
              <Button label="Cadastrar meu serviço" icon={icons.plus} onPress={() => navigation.navigate('WorkForm')} />
            </View>
          )}

          {myWork.map((p) => {
            const st = statsFor(p);
            const last = reviewsFor(p.id)[0];
            return (
              <View key={p.id} style={[panel.box, styles.card]}>
                {!!p.photos?.length && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photos} contentContainerStyle={{ gap: 6 }}>
                    {p.photos.map((uri) => <Image key={uri} source={{ uri }} style={styles.photo} accessibilityLabel="Foto do trabalho" />)}
                  </ScrollView>
                )}
                <View style={styles.head}>
                  <Avatar initials={p.initials} color={p.color} photo={p.photos?.[0]} size={52} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={text.h2} numberOfLines={1}>{p.name}</Text>
                    <Text style={text.muted}>{p.category}, {p.specialty.toLowerCase()}</Text>
                  </View>
                </View>

                <View style={styles.meta}>
                  {st.rating === null ? <Badge label="Novo no app" tone="tape" /> : <Rating value={st.rating} />}
                  <Text style={text.muted}>{st.reviewCount} {st.reviewCount === 1 ? 'avaliação' : 'avaliações'}</Text>
                  <Text style={text.muted}>Visita {brl(p.price)}</Text>
                  {p.availableToday && <Badge label="Disponível hoje" />}
                </View>

                {last && (
                  <View style={styles.review}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={styles.reviewBy}>{last.author}, {fmtDate(last.createdAt)}</Text>
                      <Stars value={last.rating} />
                    </View>
                    {!!last.text && <Text style={text.body} numberOfLines={3}>“{last.text}”</Text>}
                  </View>
                )}

                <View style={styles.actions}>
                  <Button
                    label="Ver perfil"
                    variant="secondary"
                    icon={icons.eye}
                    style={{ flex: 1 }}
                    onPress={() => { setProId(p.id); setCategory(p.category); navigation.navigate('Profile'); }}
                  />
                  <Button label="Editar" icon={icons.edit} style={{ flex: 1 }} onPress={() => navigation.navigate('WorkForm', { id: p.id })} />
                </View>
              </View>
            );
          })}

          {myWork.length > 0 && (
            <Button label="Cadastrar outro serviço" variant="secondary" icon={icons.plus} onPress={() => navigation.navigate('WorkForm')} />
          )}

          <View style={styles.note}>
            <Icon path={icons.phone} size={18} color={colors.muted} />
            <Text style={[text.muted, { flex: 1 }]}>
              Sem internet ou servidor: seus perfis, pedidos e avaliações ficam guardados só neste aparelho.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, gap: 16 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepNum: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.tape, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { fontFamily: fonts.title, fontSize: 17, color: colors.ink },
  card: { gap: 14 },
  photos: { marginHorizontal: -16, marginTop: -16, paddingHorizontal: 16, paddingTop: 16 },
  photo: { width: 132, height: 100, borderRadius: radius.md, backgroundColor: colors.line },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  review: { gap: 4, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  reviewBy: { fontFamily: fonts.semi, fontSize: 13, color: colors.muted },
  actions: { flexDirection: 'row', gap: 10 },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingHorizontal: 4 },
});
