import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, space } from '@/theme';

const SIDE_TABS: Record<string, { label: string; icon: keyof typeof Ionicons.glyphMap; activeIcon: keyof typeof Ionicons.glyphMap }> = {
  home: { label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  profile: { label: 'Profile', icon: 'person-circle-outline', activeIcon: 'person-circle' },
};

export function BottomBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const activeName = state.routes[state.index]?.name;
  const route = (name: string) => state.routes.find((r) => r.name === name);

  const side = (name: 'home' | 'profile') => {
    const r = route(name);
    if (!r) return <View style={styles.side} />;
    const active = activeName === name;
    const tab = SIDE_TABS[name];
    return (
      <Pressable
        role="tab"
        aria-selected={active}
        accessibilityLabel={tab.label}
        onPress={() => navigateToTab(r.key)}
        style={styles.side}
      >
        <Ionicons name={active ? tab.activeIcon : tab.icon} size={28} color={active ? colors.primary : colors.muted} />
        <Text style={[styles.sideLabel, active && styles.sideLabelActive]}>{tab.label}</Text>
      </Pressable>
    );
  };

  const go = route('go');
  const goActive = activeName === 'go';

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
      {side('home')}
      <View style={styles.center}>
        <Pressable
          role="tab"
          accessibilityLabel="Go: objectives"
          aria-selected={goActive}
          onPress={() => go && navigateToTab(go.key)}
          style={({ pressed }) => [styles.go, goActive && styles.goActive, pressed && styles.goPressed]}
        >
          <Text style={styles.goText}>GO</Text>
        </Pressable>
      </View>
      {side('profile')}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: space.sm,
  },
  side: { flex: 1, alignItems: 'center', gap: 2, paddingBottom: space.xs },
  sideLabel: { fontSize: 12, fontWeight: '700', color: colors.muted },
  sideLabelActive: { color: colors.primary },
  center: { flex: 1, alignItems: 'center' },
  go: {
    width: 84,
    height: 84,
    borderRadius: 42,
    marginTop: -36,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 5,
    borderColor: colors.background,
    shadowColor: colors.primaryDark,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  goActive: { backgroundColor: colors.primaryDark },
  goPressed: { transform: [{ scale: 0.95 }] },
  goText: { color: '#fff', fontSize: 26, fontWeight: '900', letterSpacing: 1 },
});
