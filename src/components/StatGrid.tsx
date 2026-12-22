import { StyleSheet, Text, View } from 'react-native';

import type { ProfileStats } from '@/lib/types';
import { colors, radius, space } from '@/theme';

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

export function StatGrid({ stats }: { stats: ProfileStats }) {
  const top = stats.top_category_name ? `${stats.top_category_emoji ?? ''} ${stats.top_category_name}`.trim() : '—';
  return (
    <View style={styles.grid}>
      <Stat value={String(stats.completed_count)} label="Objectives completed" />
      <Stat value={top} label="Most common category" />
      <Stat value={String(stats.connections_count)} label="People connected with" />
      <Stat value={String(stats.friends_count)} label="Friends" />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stat: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: space.xs,
  },
  value: { fontSize: 22, fontWeight: '900', color: colors.ink },
  label: { fontSize: 13, color: colors.muted, fontWeight: '600' },
});
