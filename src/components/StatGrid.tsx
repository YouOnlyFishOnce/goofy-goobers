import { StyleSheet, Text, View } from 'react-native';

import type { ProfileStats } from '@/lib/types';
import { colors, displayFont, space } from '@/theme';

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.label}>{label} -</Text>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

export function StatGrid({ stats }: { stats: ProfileStats }) {
  return (
    <View style={styles.grid}>
      <Stat value={String(stats.completed_count)} label="Completed" />
      <Stat value={stats.top_category_name ?? '—'} label="Top category" />
      <Stat value={String(stats.connections_count)} label="Connected" />
      <Stat value={String(stats.friends_count)} label="Friends" />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.ink,
  },
  stat: {
    flexBasis: '50%',
    paddingVertical: space.md,
    paddingRight: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: 2,
  },
  label: { fontSize: 12, fontWeight: '700', color: colors.ink },
  value: { fontFamily: displayFont, fontSize: 28, lineHeight: 34, color: colors.primary, textTransform: 'lowercase' },
});
