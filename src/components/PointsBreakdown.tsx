import { StyleSheet, Text, View } from 'react-native';

import { previewPoints } from '@/lib/scoring';
import type { ScoringConfig } from '@/lib/types';
import { colors, radius, space } from '@/theme';

function Row({ emoji, label, value }: { emoji: string; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.emoji}>{emoji}</Text>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

export function PointsBreakdown({ base, config }: { base: number; config: ScoringConfig }) {
  const p = previewPoints(base, config);
  return (
    <View style={styles.box}>
      <Row emoji="🌐" label="Vouched by someone without the app" value={`${p.web} for you`} />
      <Row emoji="🤪" label="Vouched by a goober" value={`${p.gooberDoer} for you, ${p.gooberScanner} for them`} />
      <Row emoji="🤝" label="Done together with a goober" value={`${p.together} each`} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.background, borderRadius: radius.md, padding: space.md, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  emoji: { fontSize: 18 },
  label: { flex: 1, color: colors.ink, fontSize: 14 },
  value: { fontWeight: '800', color: colors.primary, fontSize: 14 },
});
