import React, { useLayoutEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';
import { Button, ChoiceChips, Field, Footer, Icon, icons, text, Toggle, usePage } from '../components';
import { avatarColors, categories, initialsOf, Professional } from '../data';
import { useAuth } from '../auth';
import { useLocal } from '../local';
import { deletePhoto, persistPhoto } from '../photos';
import { colors, FORM_WIDTH, fonts, radius } from '../theme';
import type { ScreenProps } from '../navigation';

const MAX_PHOTOS = 6;

/** Foto já guardada de vez (não precisa copiar de novo ao salvar). */
const isStored = (uri: string) => uri.startsWith('data:') || uri.includes('/trabalhos/');

export default function WorkFormScreen({ navigation, route }: ScreenProps<'WorkForm'>) {
  const page = usePage(FORM_WIDTH);
  const { user } = useAuth();
  const { proById, savePro, deletePro } = useLocal();
  const editing = route.params?.id ? proById(route.params.id) : undefined;

  const [category, setCategory] = useState(editing?.category ?? '');
  const [specialty, setSpecialty] = useState(editing?.specialty ?? '');
  const [name, setName] = useState(editing?.name ?? user?.name ?? '');
  const [neighborhood, setNeighborhood] = useState(editing?.neighborhood ?? '');
  const [price, setPrice] = useState(editing ? String(editing.price) : '');
  const [years, setYears] = useState(editing ? String(editing.years) : '');
  const [about, setAbout] = useState(editing?.about ?? '');
  const [photos, setPhotos] = useState<string[]>(editing?.photos ?? []);
  const [availableToday, setAvailableToday] = useState(editing?.availableToday ?? true);

  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: editing ? 'Editar serviço' : 'Novo serviço' });
  }, [navigation, editing]);

  const specialties = categories.find((c) => c.name === category)?.specialties ?? [];
  const priceN = Number(price.replace(',', '.'));
  const yearsN = Number(years);

  const errors = {
    category: !category ? 'Escolha o serviço que você faz.' : '',
    specialty: category && !specialty ? 'Escolha sua especialidade principal.' : '',
    name: name.trim().length < 2 ? 'Informe o nome que os clientes vão ver.' : '',
    neighborhood: neighborhood.trim().length < 2 ? 'Informe o bairro onde você atende.' : '',
    price: !price || !Number.isFinite(priceN) || priceN < 20 || priceN > 5000 ? 'Valor entre R$ 20 e R$ 5.000.' : '',
    years: years === '' || !Number.isInteger(yearsN) || yearsN < 0 || yearsN > 60 ? 'Use um número de 0 a 60.' : '',
    about: about.trim().length < 20 ? `Escreva pelo menos 20 caracteres (faltam ${Math.max(0, 20 - about.trim().length)}).` : '',
  };
  const show = (k: keyof typeof errors) => (tried ? errors[k] : '');
  const valid = Object.values(errors).every((e) => !e);

  function chooseCategory(c: string) {
    setCategory(c);
    if (!categories.find((x) => x.name === c)?.specialties.includes(specialty)) setSpecialty('');
  }

  async function addPhotos() {
    setSaveError('');
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setSaveError('Sem acesso às fotos. Libere o acesso nos ajustes do celular para adicionar imagens.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.6,
    });
    if (!res.canceled) setPhotos((p) => [...p, ...res.assets.map((a) => a.uri)].slice(0, MAX_PHOTOS));
  }

  async function save() {
    setTried(true);
    setSaveError('');
    if (!valid || !user || busy) return;
    setBusy(true);
    try {
      const stored = await Promise.all(photos.map((uri) => (isStored(uri) ? uri : persistPhoto(uri))));
      const pro: Professional = {
        id: editing?.id ?? `u-${Crypto.randomUUID()}`,
        name: name.trim(),
        initials: initialsOf(name),
        category,
        specialty,
        neighborhood: neighborhood.trim(),
        rating: 0,
        jobs: 0,
        years: yearsN,
        price: Math.round(priceN),
        distanceKm: editing?.distanceKm ?? Math.round((0.4 + Math.random() * 3) * 10) / 10,
        color: editing?.color ?? avatarColors[Math.floor(Math.random() * avatarColors.length)],
        availableToday,
        about: about.trim(),
        reviews: [],
        ownerId: user.id,
        photos: stored,
        createdAt: editing?.createdAt ?? Date.now(),
      };
      await savePro(pro);
      // Fotos tiradas do perfil saem também do aparelho.
      editing?.photos?.filter((u) => !stored.includes(u)).forEach(deletePhoto);
      navigation.goBack();
    } catch {
      setSaveError('Não foi possível salvar. Se adicionou muitas fotos, tente com menos.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!editing) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    await deletePro(editing.id);
    editing.photos?.forEach(deletePhoto);
    navigation.popTo('Home', { tab: 'work' });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.concrete }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={[{ padding: 20, paddingTop: 8, gap: 24 }, page]} keyboardShouldPersistTaps="handled">
        <Text style={text.body}>
          {editing ? 'As mudanças aparecem na hora para quem procurar você.' : 'Preencha uma vez e seu perfil passa a aparecer na lista do serviço que você escolher.'}
        </Text>

        <View style={{ gap: 10 }}>
          <Text style={text.h2}>Que serviço você faz?</Text>
          <ChoiceChips label="Serviço" options={categories.map((c) => c.name)} value={category} onChange={chooseCategory} />
          {!!show('category') && <Text style={styles.error}>{show('category')}</Text>}
        </View>

        {!!category && (
          <View style={{ gap: 10 }}>
            <Text style={text.h2}>Especialidade principal</Text>
            <ChoiceChips label="Especialidade" options={specialties} value={specialty} onChange={setSpecialty} />
            {!!show('specialty') && <Text style={styles.error}>{show('specialty')}</Text>}
          </View>
        )}

        <View style={{ gap: 14 }}>
          <Text style={text.h2}>Sobre você</Text>
          <Field label="Nome que os clientes veem" value={name} onChangeText={setName} autoCapitalize="words" error={show('name')} />
          <Field label="Bairro onde você atende" icon={icons.pin} value={neighborhood} onChangeText={setNeighborhood} placeholder="Ex.: Vila Mariana" error={show('neighborhood')} />
          <View style={styles.pair}>
            <View style={{ flex: 1 }}>
              <Field label="Valor da visita (R$)" value={price} onChangeText={(v) => setPrice(v.replace(/[^\d,]/g, ''))} keyboardType="numeric" placeholder="120" error={show('price')} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Anos de experiência" value={years} onChangeText={(v) => setYears(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="5" error={show('years')} />
            </View>
          </View>
          <Field
            label="Como é o seu trabalho"
            multiline
            value={about}
            onChangeText={setAbout}
            placeholder="O que está incluso na visita, se leva material, se dá garantia…"
            hint="Clientes leem isso antes de contratar."
            error={show('about')}
          />
          <Toggle label="Disponível para atender hoje" value={availableToday} onChange={setAvailableToday} />
        </View>

        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text style={text.h2}>Fotos de trabalhos feitos</Text>
            <Text style={text.muted}>{photos.length} de {MAX_PHOTOS}</Text>
          </View>
          <View style={styles.photos}>
            {photos.map((uri, i) => (
              <View key={uri}>
                <Image source={{ uri }} style={styles.photo} accessibilityLabel={i === 0 ? 'Foto de perfil' : 'Foto do trabalho'} />
                {i === 0 && <Text style={styles.cover}>Perfil</Text>}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remover foto"
                  hitSlop={8}
                  onPress={() => setPhotos((p) => p.filter((u) => u !== uri))}
                  style={styles.remove}
                >
                  <Icon path={icons.close} size={14} color="#fff" strokeWidth={2.6} />
                </Pressable>
              </View>
            ))}
            {photos.length < MAX_PHOTOS && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Adicionar fotos"
                onPress={addPhotos}
                style={({ pressed }) => [styles.add, photos.length === 0 && styles.addWide, pressed && { backgroundColor: colors.tapeSoft }]}
              >
                <Icon path={icons.camera} size={26} />
                <Text style={styles.addText}>{photos.length === 0 ? 'Adicionar fotos' : 'Mais'}</Text>
              </Pressable>
            )}
          </View>
          <Text style={text.muted}>A primeira foto vira sua foto de perfil. Mostre o antes e o depois, se tiver.</Text>
        </View>

        {!!saveError && <Text accessibilityRole="alert" style={styles.alert}>{saveError}</Text>}
        {tried && !valid && <Text accessibilityRole="alert" style={styles.alert}>Confira os campos marcados em vermelho.</Text>}

        {editing && (
          <Pressable accessibilityRole="button" onPress={remove} style={styles.delete}>
            <Icon path={icons.trash} size={20} color={colors.danger} />
            <Text style={styles.deleteText}>{confirmDelete ? 'Toque de novo para excluir de vez' : 'Excluir este serviço'}</Text>
          </Pressable>
        )}
      </ScrollView>
      <Footer>
        <Button
          label={busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Publicar meu serviço'}
          disabled={busy}
          style={{ flex: 1 }}
          onPress={save}
        />
      </Footer>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  error: { fontFamily: fonts.semi, fontSize: 13, color: colors.danger },
  alert: {
    fontFamily: fonts.semi, fontSize: 14, lineHeight: 20, color: colors.danger, backgroundColor: colors.dangerSoft,
    padding: 12, borderRadius: radius.md, overflow: 'hidden',
  },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: 96, height: 96, borderRadius: radius.md, backgroundColor: colors.line },
  cover: {
    position: 'absolute', left: 6, bottom: 6, fontFamily: fonts.bold, fontSize: 11, color: colors.ink,
    backgroundColor: colors.tape, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.sm, overflow: 'hidden',
  },
  remove: {
    position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.ink,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.concrete,
  },
  add: {
    width: 96, height: 96, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted,
    backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center', gap: 4,
  },
  addWide: { width: '100%', height: 112 },
  addText: { fontFamily: fonts.semi, fontSize: 14, color: colors.ink },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48 },
  deleteText: { fontFamily: fonts.bold, fontSize: 15, color: colors.danger },
});
