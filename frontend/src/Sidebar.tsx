import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from './auth';
import { Icon, icons, SideTape, text } from './components';
import { initialsOf } from './data';
import { useInstall } from './install';
import { useTabs } from './tabs';
import { colors, fonts, radius, SIDEBAR_WIDTH } from './theme';
import type { Tab } from './navigation';

/** Menu do computador: fica ao lado de todas as telas, com a trena na borda. */
export function Sidebar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const { user, signOut } = useAuth();
  const items = useTabs();
  const install = useInstall();

  return (
    <View style={styles.bar}>
      <SideTape />
      <Text style={styles.logo}>ResolveJá</Text>

      <View accessibilityRole="tablist" style={{ gap: 4 }}>
        {items.map((it) => {
          const on = it.key === tab;
          return (
            <Pressable
              key={it.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={it.dot ? `${it.label}, tem novidade` : it.label}
              onPress={() => onChange(it.key)}
              style={[styles.item, on && { backgroundColor: colors.ink }]}
            >
              <Icon path={it.icon} size={22} color={on ? colors.tape : colors.ink} strokeWidth={on ? 2.1 : 1.8} />
              <Text style={[styles.itemText, on && { color: '#fff' }]}>{it.label}</Text>
              {it.dot && <View style={styles.dot} />}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.bottom}>
        {install && (
          <Pressable accessibilityRole="button" onPress={install} style={[styles.item, styles.outlined]}>
            <Icon path={icons.download} size={20} />
            <Text style={styles.itemText}>Instalar o app</Text>
          </Pressable>
        )}
        {user && (
          <View style={styles.user}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{initialsOf(user.name)}</Text></View>
            <Text style={[text.strong, { flex: 1 }]} numberOfLines={1}>{user.name}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Sair da conta" onPress={signOut} style={styles.logout}>
              <Icon path={icons.logout} size={20} />
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { width: SIDEBAR_WIDTH, backgroundColor: colors.tape, paddingVertical: 28, paddingLeft: 16, paddingRight: 34, gap: 28 },
  logo: { fontFamily: fonts.display, fontSize: 38, lineHeight: 40, color: colors.ink, paddingHorizontal: 12 },
  item: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, borderRadius: radius.md },
  itemText: { flex: 1, fontFamily: fonts.semi, fontSize: 16, color: colors.ink },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger },
  bottom: { marginTop: 'auto', gap: 16 },
  outlined: { borderWidth: 1.5, borderColor: colors.ink },
  user: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 4 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.title, fontSize: 15, color: colors.tape },
  logout: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
