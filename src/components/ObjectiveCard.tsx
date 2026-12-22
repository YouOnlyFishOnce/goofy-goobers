import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, Card } from '@/components/ui';
import type { Category, Objective, ObjectivePref } from '@/lib/types';
import { colors, space } from '@/theme';

type Props = {
  objective: Objective;
  category?: Category;
  preference?: ObjectivePref;
  onPress: () => void;
  onToggleFavorite?: () => void;
};

export function ObjectiveCard({ objective, category, preference, onPress, onToggleFavorite }: Props) {
  const favorite = preference === 'favorite';
  return (
    <Card onPress={onPress} style={[styles.card, preference === 'hidden' && styles.hidden]}>
      <Text style={styles.emoji}>{category?.emoji ?? '⭐'}</Text>
      <View style={styles.body}>
        <Text style={styles.title}>{objective.title}</Text>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>{category?.name ?? objective.category}</Text>
          {!objective.is_active ? <Badge label="Inactive" tone="warning" /> : null}
          {preference === 'hidden' ? <Badge label="Hidden" tone="warning" /> : null}
        </View>
      </View>
      <View style={styles.right}>
        <Text style={styles.points}>{objective.base_points}</Text>
        <Text style={styles.pointsLabel}>pts</Text>
      </View>
      {onToggleFavorite ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorite ? 'Remove from favorites' : 'Add to favorites'}
          hitSlop={10}
          onPress={onToggleFavorite}
        >
          <Ionicons name={favorite ? 'star' : 'star-outline'} size={22} color={favorite ? colors.primary : colors.muted} />
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  hidden: { opacity: 0.55 },
  emoji: { fontSize: 30 },
  body: { flex: 1, gap: 4 },
  title: { fontSize: 16, fontWeight: '800', color: colors.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  meta: { fontSize: 13, color: colors.muted },
  right: { alignItems: 'center' },
  points: { fontSize: 20, fontWeight: '900', color: colors.primary },
  pointsLabel: { fontSize: 11, color: colors.muted, fontWeight: '700' },
});
