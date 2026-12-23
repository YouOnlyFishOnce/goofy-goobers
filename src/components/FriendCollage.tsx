import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { StarMark } from '@/components/StarMark';
import { timeAgo } from '@/lib/format';
import { avatarUrl } from '@/lib/photos';
import type { AttemptWithDetails } from '@/lib/types';
import { colors, displayFont, space } from '@/theme';

type Completion = AttemptWithDetails & { photo_url: string | null };

const TILE_TONES = [colors.accentSoft, '#E6DCCF', '#D9E2EE', '#EDE2D6'];

/** Collage of friends who finished an objective; one tile per friend. */
export function FriendCollage({ completions, objectiveTitle }: { completions: Completion[]; objectiveTitle: string }) {
  if (!completions.length) {
    return (
      <View style={styles.empty}>
        <StarMark size={22} />
        <Text style={styles.emptyText}>
          Be the first of your friends to {objectiveTitle.charAt(0).toLowerCase() + objectiveTitle.slice(1)}.
        </Text>
      </View>
    );
  }

  const [lead, ...rest] = completions;
  return (
    <View style={styles.grid}>
      <Tile attempt={lead} index={0} size={rest.length ? 'large' : 'single'} />
      {rest.length ? (
        <View style={styles.side}>
          {rest.slice(0, 4).map((a, i) => (
            <Tile key={a.id} attempt={a} index={i + 1} size="small" />
          ))}
          {rest.length > 4 ? (
            <View style={[styles.tile, styles.more]}>
              <Text style={styles.moreText}>+{rest.length - 4}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Tile({ attempt, index, size }: { attempt: Completion; index: number; size: 'large' | 'single' | 'small' }) {
  const name = attempt.doer?.display_name ?? 'A friend';
  const big = size !== 'small';
  const hasImage = Boolean(attempt.photo_url || attempt.doer?.avatar_path);
  return (
    <Pressable
      onPress={() => router.push(`/user/${attempt.user_id}`)}
      role="button"
      aria-label={`${name} completed this`}
      style={({ pressed }) => [
        styles.tile,
        styles[size],
        { backgroundColor: TILE_TONES[index % TILE_TONES.length] },
        pressed && styles.pressed,
      ]}
    >
      {attempt.photo_url ? (
        <Image source={{ uri: attempt.photo_url }} style={styles.photo} accessibilityLabel={`${name}'s photo`} />
      ) : attempt.doer?.avatar_path ? (
        <Image source={{ uri: avatarUrl(attempt.doer.avatar_path) }} style={styles.photo} accessibilityLabel={`${name}'s profile photo`} />
      ) : (
        <Text style={big ? styles.emojiLarge : styles.emoji}>🤪</Text>
      )}
      <View style={[styles.caption, hasImage ? styles.captionOnPhoto : styles.captionWide]}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        {big && attempt.completed_at ? <Text style={styles.when}>{timeAgo(attempt.completed_at)}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: space.sm },
  side: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, alignContent: 'flex-start' },
  tile: { justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  large: { flex: 1, aspectRatio: 1 },
  single: { width: '50%', aspectRatio: 1 },
  small: { width: '47%', aspectRatio: 1 },
  pressed: { opacity: 0.7 },
  emoji: { fontSize: 30 },
  emojiLarge: { fontSize: 64 },
  photo: { ...StyleSheet.absoluteFill },
  caption: { position: 'absolute', left: space.sm, bottom: space.sm },
  captionWide: { right: space.sm },
  captionOnPhoto: { maxWidth: '85%', backgroundColor: colors.surface, paddingHorizontal: 6, paddingVertical: 3 },
  name: { fontSize: 12, fontWeight: '700', color: colors.ink },
  when: { fontSize: 11, color: colors.muted },
  more: { width: '47%', aspectRatio: 1, backgroundColor: colors.accent },
  moreText: { fontFamily: displayFont, fontSize: 28, color: colors.onPrimary },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  emptyText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.ink },
});
