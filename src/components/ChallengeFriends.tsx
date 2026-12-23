import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Avatar, Button, ErrorText } from '@/components/ui';
import { getFriends, getSentChallengeIds, sendChallenge } from '@/lib/api';
import type { FriendRow } from '@/lib/types';
import { colors, space } from '@/theme';

/** "Challenge a friend" toggle that expands into a friend picker for one objective. */
export function ChallengeFriends({ userId, objectiveId }: { userId: string; objectiveId: string }) {
  const [open, setOpen] = useState(false);
  const [friends, setFriends] = useState<FriendRow[] | null>(null);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next || friends) return;
    setError(null);
    try {
      const [all, already] = await Promise.all([getFriends(), getSentChallengeIds(userId, objectiveId)]);
      setFriends(all.filter((f) => f.status === 'accepted'));
      setSent(already);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const challenge = async (friend: FriendRow) => {
    setSending(friend.user_id);
    setError(null);
    try {
      await sendChallenge(friend.user_id, objectiveId);
      setSent(new Set(sent).add(friend.user_id));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(null);
    }
  };

  return (
    <View style={styles.wrap}>
      <Button
        title="Challenge a friend"
        variant="secondary"
        icon={<Ionicons name={open ? 'chevron-up' : 'flag-outline'} size={18} color={colors.accent} />}
        onPress={toggle}
      />
      {open ? (
        <View style={styles.list}>
          <ErrorText message={error} />
          {!friends && !error ? <ActivityIndicator color={colors.primary} /> : null}
          {friends && friends.length === 0 ? (
            <Text style={styles.empty}>Add friends first, then you can send them objectives to do.</Text>
          ) : null}
          {friends?.map((f) => {
            const done = sent.has(f.user_id);
            return (
              <View key={f.user_id} style={styles.row}>
                <Avatar emoji={f.avatar_emoji} />
                <View style={styles.flex}>
                  <Text style={styles.name}>{f.display_name}</Text>
                  <Text style={styles.meta}>@{f.username}</Text>
                </View>
                <Button
                  title={done ? 'Sent' : 'Challenge'}
                  variant={done ? 'ghost' : 'primary'}
                  disabled={done}
                  loading={sending === f.user_id}
                  onPress={() => challenge(f)}
                  style={styles.send}
                />
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  list: { gap: space.sm, paddingTop: space.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  flex: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 13, color: colors.muted },
  send: { minWidth: 110 },
  empty: { fontSize: 14, color: colors.muted },
});
