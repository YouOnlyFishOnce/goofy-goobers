import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, displayFont, space } from '@/theme';

const LABELS = { home: 'home', go: 'go', profile: 'profile' } as const;
type TabName = keyof typeof LABELS;

export function BottomBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const activeName = state.routes[state.index]?.name;

  const tab = (name: TabName) => {
    const r = state.routes.find((route) => route.name === name);
    if (!r) return <View style={styles.tab} />;
    const active = activeName === name;
    return (
      <Pressable
        role="tab"
        aria-selected={active}
        accessibilityLabel={name === 'go' ? 'Go: objectives' : LABELS[name]}
        onPress={() => navigateToTab(r.key)}
        style={({ pressed }) => [styles.tab, name === 'go' && styles.go, name === 'go' && active && styles.goActive, pressed && styles.pressed]}
      >
        <Text style={[styles.label, active && styles.labelActive, name === 'go' && styles.goLabel]}>{LABELS[name]}</Text>
        {name !== 'go' ? <View style={[styles.marker, active && styles.markerActive]} /> : null}
      </Pressable>
    );
  };

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.sm) }]}>
      {tab('home')}
      {tab('go')}
      {tab('profile')}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.ink,
    paddingTop: space.sm,
    paddingHorizontal: space.lg,
    gap: space.lg,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: space.sm, gap: 6 },
  go: { backgroundColor: colors.primary, borderRadius: 2 },
  goActive: { backgroundColor: colors.accent },
  pressed: { opacity: 0.7 },
  label: { fontFamily: displayFont, fontSize: 20, lineHeight: 24, color: colors.muted },
  labelActive: { color: colors.ink },
  goLabel: { color: colors.onPrimary, fontSize: 26, lineHeight: 30 },
  marker: { width: 18, height: 2, backgroundColor: 'transparent' },
  markerActive: { backgroundColor: colors.primary },
});
