import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar, Badge, Card } from '@/components/ui';
import { timeAgo } from '@/lib/format';
import type { AttemptWithDetails } from '@/lib/types';
import { colors, space } from '@/theme';

function describe(item: AttemptWithDetails, meId: string) {
  const doer = item.user_id === meId ? 'You' : (item.doer?.display_name ?? 'A goober');
  const scanner = item.scanner_id === meId ? 'you' : (item.scanner?.display_name ?? 'a goober');
  if (item.status === 'in_progress') return `${doer} started`;
  if (item.status === 'abandoned') return `${doer} dropped`;
  switch (item.completion_mode) {
    case 'together':
      return `${doer} and ${scanner} completed together`;
    case 'goober':
      return `${doer} completed, vouched by ${scanner}`;
    default:
      return `${doer} completed, vouched by a new friend`;
  }
}

function pointsLine(item: AttemptWithDetails, meId: string) {
  if (item.status !== 'completed') return null;
  if (item.scanner_id === meId) return `+${item.scanner_points ?? 0} pts for you`;
  if (item.completion_mode === 'together') return `+${item.doer_points} pts each`;
  return `+${item.doer_points} pts`;
}

export function FeedItem({ item, meId }: { item: AttemptWithDetails; meId: string }) {
  const category = item.objective.category_info;
  const inProgress = item.status === 'in_progress';
  const points = pointsLine(item, meId);
  return (
    <Card onPress={() => router.push(`/attempt/${item.id}`)} style={[styles.card, inProgress && styles.inProgress]}>
      <View style={styles.row}>
        <Avatar emoji={item.doer?.avatar_emoji ?? '🤪'} />
        <View style={styles.body}>
          <Text style={styles.who}>{describe(item, meId)}</Text>
          <Text style={styles.time}>{timeAgo(item.last_activity_at)}</Text>
        </View>
        {inProgress ? <Badge label="In progress" tone="warning" /> : points ? <Badge label={points} tone="success" /> : null}
      </View>
      <View style={styles.objective}>
        <Text style={styles.emoji}>{category?.emoji ?? '⭐'}</Text>
        <View style={styles.body}>
          <Text style={styles.title}>{item.objective.title}</Text>
          <Text style={styles.meta}>
            {category?.name ?? item.objective.category} · {item.objective.base_points} base pts
          </Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  inProgress: { borderColor: colors.warning, borderWidth: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  body: { flex: 1 },
  who: { fontSize: 15, fontWeight: '700', color: colors.ink },
  time: { fontSize: 12, color: colors.muted, marginTop: 2 },
  objective: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.background,
    borderRadius: 14,
    padding: space.md,
  },
  emoji: { fontSize: 28 },
  title: { fontSize: 17, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
});
