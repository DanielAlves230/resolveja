import React, { useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { colors, FORM_WIDTH, fonts, MAX_APP_WIDTH, PAGE_WIDTH, radius, SIDEBAR_WIDTH, WIDE_FROM } from './theme';

/** Verdadeiro no navegador de computador, onde o app usa o menu lateral e a tela toda. */
export function useWide() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= WIDE_FROM;
}

/** Largura útil do app: a da tela, menos o menu lateral no computador; em janelas estreitas, a de um celular. */
export function useAppWidth() {
  const { width } = useWindowDimensions();
  const wide = useWide();
  if (Platform.OS !== 'web') return width;
  return wide ? width - SIDEBAR_WIDTH : Math.min(width, MAX_APP_WIDTH);
}

/** No computador, centraliza o conteúdo e limita a largura. No celular, não muda nada. */
export function usePage(maxWidth: number = PAGE_WIDTH): ViewStyle | undefined {
  return useWide() ? { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: 40 } : undefined;
}

/** Cartões em uma coluna no celular e em duas no computador. */
export function Grid({ children, gap = 10 }: { children: React.ReactNode; gap?: number }) {
  const wide = useWide();
  return (
    <View style={wide ? styles.gridWide : { gap }}>
      {React.Children.map(children, (child) => <View style={wide && styles.gridItem}>{child}</View>)}
    </View>
  );
}

/* ---------- Ícones (traço 24×24) ---------- */

export const icons = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  close: 'M7 7l10 10M17 7L7 17',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  tool: 'M14 6a4 4 0 0 0 5 5l-9 9a2 2 0 0 1-3-3l9-9a4 4 0 0 0-2-2z',
  chevron: 'M9 6l6 6-6 6',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  orders: 'M9 3h6v3H9zM7 4.5H5V21h14V4.5h-2M8.5 11h7M8.5 15h4.5',
  work: 'M3 9h18v11H3zM8 9V6a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3M3 14h18M11 14v2h2v-2',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  phone: 'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2',
  sparkle: 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z',
  send: 'M4 12l16-8-6 16-3-7zM11 13l9-9',
  chat: 'M4 5h16v11H9l-5 4z',
  stop: 'M7 7h10v10H7z',
  download: 'M12 4v11M7.5 11L12 15.5 16.5 11M5 20h14',
  refresh: 'M20 12a8 8 0 1 1-2.4-5.7M20 4v5h-5',
};

export function Icon({
  path, size = 24, color = colors.ink, fill = 'none', strokeWidth = 1.9,
}: { path: string; size?: number; color?: string; fill?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d={path} />
    </Svg>
  );
}

/* ---------- Trena: a borda do topo das telas ---------- */

export function Tape({ height = 28 }: { height?: number }) {
  const width = useAppWidth();
  const step = 7; // cada risquinho é "1 mm"
  const marks: React.ReactNode[] = [];
  for (let i = 1; i * step < width; i++) {
    const x = i * step;
    const cm = i % 10 === 0;
    const half = i % 5 === 0;
    const h = cm ? height * 0.6 : half ? height * 0.4 : height * 0.24;
    marks.push(<Line key={i} x1={x} x2={x} y1={height} y2={height - h} stroke={colors.ink} strokeWidth={cm ? 1.6 : 1} />);
    if (cm) {
      marks.push(
        <SvgText key={`n${i}`} x={x + 3} y={height - h + 9} fontSize={11} fontFamily={fonts.numeral} fill={colors.ink}>
          {String(i / 10)}
        </SvgText>,
      );
    }
  }
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ height, backgroundColor: colors.tape, overflow: 'hidden' }}>
      <Svg width={width} height={height}>{marks}</Svg>
    </View>
  );
}

/** A mesma trena, na vertical: a borda do menu lateral no computador. */
export function SideTape({ width = 26 }: { width?: number }) {
  const { height } = useWindowDimensions();
  const marks: React.ReactNode[] = [];
  for (let i = 1; i * 7 < height; i++) {
    const y = i * 7;
    const cm = i % 10 === 0;
    const w = cm ? width * 0.62 : i % 5 === 0 ? width * 0.4 : width * 0.24;
    marks.push(<Line key={i} y1={y} y2={y} x1={width} x2={width - w} stroke={colors.ink} strokeWidth={cm ? 1.6 : 1} />);
    if (cm) {
      marks.push(
        <SvgText key={`n${i}`} x={width - w} y={y - 3} fontSize={11} fontFamily={fonts.numeral} fill={colors.ink}>
          {String(i / 10)}
        </SvgText>,
      );
    }
  }
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none" style={[styles.sideTape, { width }]}>
      <Svg width={width} height={height}>{marks}</Svg>
    </View>
  );
}

/** Progresso do pedido, desenhado como uma trena que vai sendo puxada. */
export function StepTape({ step, labels }: { step: number; labels: string[] }) {
  const width = useAppWidth();
  const total = labels.length;
  const ticks: React.ReactNode[] = [];
  for (let i = 1; i * 7 < width; i++) {
    const x = i * 7;
    ticks.push(<Line key={i} x1={x} x2={x} y1={12} y2={i % 5 === 0 ? 3 : 7} stroke={colors.ink} strokeOpacity={0.28} strokeWidth={1} />);
  }
  return (
    <View
      style={{ gap: 10 }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Passo ${step} de ${total}: ${labels[step - 1]}`}
      accessibilityValue={{ min: 1, max: total, now: step }}
    >
      <View style={styles.stepTrack}>
        <View style={[styles.stepFill, { width: `${(step / total) * 100}%` }]} />
        <Svg width={width} height={12} style={StyleSheet.absoluteFill}>{ticks}</Svg>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {labels.map((l, i) => (
          <Text
            key={l}
            style={[
              styles.stepLabel,
              { textAlign: i === 0 ? 'left' : i === total - 1 ? 'right' : 'center' },
              i + 1 === step && { color: colors.ink, fontFamily: fonts.bold },
            ]}
          >
            {i + 1}. {l}
          </Text>
        ))}
      </View>
    </View>
  );
}

/* ---------- Básicos ---------- */

export function Avatar({ initials, color, size = 48, photo }: { initials: string; color: string; size?: number; photo?: string }) {
  if (photo) {
    return <Image source={{ uri: photo }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.line }} />;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontFamily: fonts.title, fontSize: size * 0.42, letterSpacing: 0.5 }}>{initials}</Text>
    </View>
  );
}

type Variant = 'primary' | 'secondary' | 'tape';
const variants: Record<Variant, { bg: string; pressed: string; fg: string; border: string }> = {
  primary: { bg: colors.ink, pressed: colors.inkPressed, fg: '#fff', border: colors.ink },
  secondary: { bg: colors.paper, pressed: colors.concrete, fg: colors.ink, border: colors.ink },
  tape: { bg: colors.tape, pressed: '#EDB300', fg: colors.ink, border: colors.tape },
};

export function Button({
  label, onPress, variant = 'primary', disabled, icon, style,
}: { label: string; onPress: () => void; variant?: Variant; disabled?: boolean; icon?: string; style?: ViewStyle }) {
  const v = variants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: pressed ? v.pressed : v.bg, borderColor: v.border, opacity: disabled ? 0.38 : 1 },
        style,
      ]}
    >
      {icon && <Icon path={icon} size={20} color={v.fg} />}
      <Text style={[styles.btnText, { color: v.fg }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options, value, onChange, label,
}: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, checked: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segmentItem, on && { backgroundColor: colors.ink }]}
          >
            <Text style={[styles.segmentText, on && { color: '#fff' }]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={styles.toggle}
    >
      <View style={[styles.box, value && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
        {value && <Icon path={icons.check} size={16} color="#fff" strokeWidth={2.6} />}
      </View>
      <Text style={styles.toggleText}>{label}</Text>
    </Pressable>
  );
}

type FieldProps = TextInputProps & {
  label?: string;
  icon?: string;
  hint?: string;
  /** Mensagem de erro: deixa a borda vermelha e aparece no lugar da dica. */
  error?: string;
  ref?: React.Ref<React.ComponentRef<typeof TextInput>>;
};

export function Field({ label, icon, hint, error, multiline, style, onFocus, onBlur, ...rest }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {!!label && <Text style={text.label}>{label}</Text>}
      <View
        style={[
          styles.field,
          multiline && { height: undefined, minHeight: 112, alignItems: 'flex-start', paddingVertical: 12 },
          focused && { borderColor: colors.ink },
          !!error && { borderColor: colors.danger },
        ]}
      >
        {!!icon && <Icon path={icon} size={20} color={colors.muted} />}
        <TextInput
          placeholderTextColor={colors.muted}
          accessibilityLabel={label ?? rest.placeholder}
          multiline={multiline}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          style={[styles.input, multiline && { minHeight: 88, textAlignVertical: 'top' }, style]}
          {...rest}
        />
      </View>
      {error ? (
        <Text style={[text.muted, { color: colors.danger, fontFamily: fonts.semi }]} accessibilityLiveRegion="polite">{error}</Text>
      ) : (
        !!hint && <Text style={text.muted}>{hint}</Text>
      )}
    </View>
  );
}

export function Rating({ value, size = 15 }: { value: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }} accessibilityLabel={`Nota ${value.toFixed(1).replace('.', ',')}`}>
      <Icon path={icons.star} size={size} color="#D69E00" fill={colors.tape} strokeWidth={1.4} />
      <Text style={{ fontFamily: fonts.bold, fontSize: size, color: colors.ink }}>{value.toFixed(1).replace('.', ',')}</Text>
    </View>
  );
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 1 }} accessibilityLabel={`${value} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} path={icons.star} size={size} color={n <= value ? '#D69E00' : colors.line} fill={n <= value ? colors.tape : 'none'} strokeWidth={1.4} />
      ))}
    </View>
  );
}

export function Badge({ label, tone = 'ok' }: { label: string; tone?: 'ok' | 'tape' }) {
  const bg = tone === 'ok' ? colors.okSoft : colors.tapeSoft;
  const fg = tone === 'ok' ? colors.ok : colors.ink;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {tone === 'ok' && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: fg }} />}
      <Text style={{ fontFamily: fonts.semi, fontSize: 12, color: fg }}>{label}</Text>
    </View>
  );
}

export function SectionTitle({ title, aside }: { title: string; aside?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
      <Text style={text.h2} accessibilityRole="header">{title}</Text>
      {!!aside && <Text style={text.muted}>{aside}</Text>}
    </View>
  );
}

/** Barra de ações no fim da tela. No computador, os botões acompanham a largura do conteúdo. */
export function Footer({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const page = usePage(FORM_WIDTH);
  return (
    <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
      <View style={[styles.footerRow, page]}>{children}</View>
    </View>
  );
}

/** Escolha de uma opção entre várias, em "pílulas" que quebram linha. */
export function ChoiceChips({
  options, value, onChange, label,
}: { options: string[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, checked: on }}
            onPress={() => onChange(o)}
            style={[styles.chip, on && { backgroundColor: colors.ink, borderColor: colors.ink }]}
          >
            {on && <Icon path={icons.check} size={15} color={colors.tape} strokeWidth={2.6} />}
            <Text style={[styles.chipText, on && { color: '#fff' }]}>{o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Topo das abas: amarelo com a trena no celular; no computador, o amarelo já está no menu lateral. */
export function TabHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const page = usePage();
  if (page) {
    return (
      <View style={[styles.tabHeaderWide, page]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={text.hero} accessibilityRole="header">{title}</Text>
          {!!subtitle && <Text style={styles.tabHeaderSub}>{subtitle}</Text>}
        </View>
        {right}
      </View>
    );
  }
  return (
    <View>
      <View style={[styles.tabHeader, { paddingTop: insets.top + 16 }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={text.display} accessibilityRole="header">{title}</Text>
          {!!subtitle && <Text style={styles.tabHeaderSub}>{subtitle}</Text>}
        </View>
        {right}
      </View>
      <Tape height={24} />
    </View>
  );
}

export type TabItem<T extends string> = { key: T; label: string; icon: string; dot?: boolean };

export function TabBar<T extends string>({ items, value, onChange }: { items: TabItem<T>[]; value: T; onChange: (t: T) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Pressable
            key={it.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={it.dot ? `${it.label}, tem novidade` : it.label}
            onPress={() => onChange(it.key)}
            style={styles.tabItem}
          >
            <View style={[styles.tabIcon, on && { backgroundColor: colors.tape }]}>
              <Icon path={it.icon} size={22} color={on ? colors.ink : colors.muted} strokeWidth={on ? 2.1 : 1.8} />
              {it.dot && <View style={styles.tabDot} />}
            </View>
            <Text style={[styles.tabLabel, on && { color: colors.ink, fontFamily: fonts.bold }]}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- Estilos compartilhados ---------- */

export const text = StyleSheet.create({
  /** Título das telas no computador. */
  hero: { fontFamily: fonts.display, fontSize: 52, lineHeight: 54, color: colors.ink },
  display: { fontFamily: fonts.display, fontSize: 38, lineHeight: 40, color: colors.ink },
  title: { fontFamily: fonts.title, fontSize: 30, lineHeight: 33, color: colors.ink },
  h2: { fontFamily: fonts.title, fontSize: 22, lineHeight: 26, color: colors.ink },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.body },
  strong: { fontFamily: fonts.semi, fontSize: 15, lineHeight: 20, color: colors.ink },
  label: { fontFamily: fonts.semi, fontSize: 14, color: colors.ink },
  muted: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
  step: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
});

export const panel = StyleSheet.create({
  box: { backgroundColor: colors.paper, borderRadius: radius.lg, padding: 16 },
  hairline: { height: 1, backgroundColor: colors.line },
});

const styles = StyleSheet.create({
  btn: {
    minHeight: 54, borderRadius: radius.md, borderWidth: 1.5, paddingHorizontal: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  btnText: { fontFamily: fonts.bold, fontSize: 16 },
  segment: {
    flexDirection: 'row', backgroundColor: colors.paper, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.line, padding: 4, gap: 4,
  },
  segmentItem: { flex: 1, minHeight: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segmentText: { fontFamily: fonts.semi, fontSize: 14, color: colors.ink },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, alignSelf: 'flex-start' },
  box: {
    width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: colors.muted,
    backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center',
  },
  toggleText: { fontFamily: fonts.medium, fontSize: 15, color: colors.ink },
  field: {
    height: 52, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.paper,
    borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 14,
  },
  // A borda do campo já mostra o foco; tira o contorno duplicado do navegador.
  input: { flex: 1, alignSelf: 'stretch', fontFamily: fonts.regular, fontSize: 16, color: colors.ink, padding: 0, outlineWidth: 0, outlineColor: 'transparent' },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill,
  },
  stepTrack: { height: 12, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  stepFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: colors.tape },
  stepLabel: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14,
    borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.paper,
  },
  chipText: { fontFamily: fonts.semi, fontSize: 14, color: colors.ink },
  tabHeader: { backgroundColor: colors.tape, paddingHorizontal: 20, paddingBottom: 16, flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  tabHeaderWide: { paddingTop: 36, paddingBottom: 4, flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  tabHeaderSub: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.ink },
  tabBar: {
    flexDirection: 'row', backgroundColor: colors.paper, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 3, minHeight: 52 },
  tabIcon: { width: 56, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  tabDot: {
    position: 'absolute', top: 3, right: 13, width: 9, height: 9, borderRadius: 5,
    backgroundColor: colors.danger, borderWidth: 1.5, borderColor: colors.paper,
  },
  tabLabel: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
  footer: {
    backgroundColor: colors.paper, borderTopWidth: 1, borderTopColor: colors.line,
    paddingHorizontal: 20, paddingTop: 14,
  },
  footerRow: { flexDirection: 'row', gap: 10 },
  gridWide: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', rowGap: 16 },
  gridItem: { width: '49.2%' },
  sideTape: { position: 'absolute', top: 0, bottom: 0, right: 0, overflow: 'hidden' },
});
