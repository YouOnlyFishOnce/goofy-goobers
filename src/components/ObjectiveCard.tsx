import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, Card } from '@/components/ui';
import type { Category, Objective, ObjectivePref } from '@/lib/types';
import { colors, displayFont, space } from '@/theme';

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
      <View style={styles.body}>
        <Text style={styles.category}>{category?.name ?? objective.category}</Text>
        <Text style={styles.title}>{objective.title}</Text>
        {!objective.is_active || preference === 'hidden' ? (
          <View style={styles.metaRow}>
            {!objective.is_active ? <Badge label="Inactive" tone="warning" /> : null}
            {preference === 'hidden' ? <Badge label="Hidden" tone="warning" /> : null}
          </View>
        ) : null}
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
          <Ionicons name={favorite ? 'bookmark' : 'bookmark-outline'} size={20} color={favorite ? colors.primary : colors.muted} />
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.md },
  hidden: { opacity: 0.55 },
  body: { flex: 1, gap: 2 },
  category: { fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  title: { fontSize: 16, fontWeight: '600', color: colors.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 4 },
  right: { alignItems: 'flex-end' },
  points: { fontFamily: displayFont, fontSize: 26, lineHeight: 30, color: colors.primary },
  pointsLabel: { fontSize: 11, color: colors.muted },
});
