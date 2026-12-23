import { StyleSheet, Text, View } from 'react-native';

import { previewPoints } from '@/lib/scoring';
import type { ScoringConfig } from '@/lib/types';
import { colors, space } from '@/theme';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

export function PointsBreakdown({ base, config }: { base: number; config: ScoringConfig }) {
  const p = previewPoints(base, config);
  return (
    <View style={styles.box}>
      <Row label="Vouched by someone without the app" value={`${p.web} for you`} />
      <Row label="Vouched by a goober" value={`${p.gooberDoer} for you, ${p.gooberScanner} for them`} />
      <Row label="Done together with a goober" value={`${p.together} each`} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.ink },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  label: { flex: 1, color: colors.ink, fontSize: 14 },
  value: { fontWeight: '700', color: colors.primary, fontSize: 14 },
});
