import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar, Button, Card, Empty, ErrorText, Loading, SectionTitle } from '@/components/ui';
import { getFriends, getIncomingChallenges, respondChallenge, respondFriendRequest, type IncomingChallenge } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { timeAgo } from '@/lib/format';
import type { FriendRow } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { colors, displayFont, space } from '@/theme';

export default function Friends() {
  const { userId } = useMe();
  const { data, error, loading, refreshing, reload } = useLoad(async () => {
    const [friends, challenges] = await Promise.all([getFriends(), getIncomingChallenges(userId)]);
    return { friends, challenges };
  }, [userId]);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading) return <Loading />;

  const rows = data?.friends ?? [];
  const challenges = data?.challenges ?? [];
  const incoming = rows.filter((r) => r.status === 'pending' && !r.requested_by_me);
  const outgoing = rows.filter((r) => r.status === 'pending' && r.requested_by_me);
  const friends = rows.filter((r) => r.status === 'accepted');

  const respond = async (row: FriendRow, accept: boolean) => {
    setActionError(null);
    try {
      await respondFriendRequest(row.user_id, accept);
      reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    }
  };

  const answer = async (challenge: IncomingChallenge, accept: boolean) => {
    setActionError(null);
    try {
      await respondChallenge(challenge.id, accept);
      if (accept) router.push(`/objective/${challenge.objective_id}`);
      else reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.primary} />}
    >
      <ErrorText message={error ?? actionError} />

      {challenges.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle>Challenges</SectionTitle>
          {challenges.map((c) => (
            <Card key={c.id} style={[styles.card, styles.challenge]}>
              <View style={styles.row}>
                <Avatar emoji={c.challenger?.avatar_emoji ?? '🤪'} />
                <View style={styles.flex}>
                  <Text style={styles.meta}>
                    {c.challenger?.display_name ?? 'A friend'} challenged you · {timeAgo(c.created_at)}
                  </Text>
                  <Text style={styles.challengeTitle}>{c.objective?.title ?? 'An objective'}</Text>
                </View>
                {c.objective ? (
                  <View style={styles.points}>
                    <Text style={styles.pointsValue}>{c.objective.base_points}</Text>
                    <Text style={styles.meta}>pts</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.row}>
                <Button title="Take it on" style={styles.flex} onPress={() => answer(c, true)} />
                <Button title="Not now" variant="ghost" style={styles.flex} onPress={() => answer(c, false)} />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      {incoming.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle>Friend requests</SectionTitle>
          {incoming.map((row) => (
            <Card key={row.user_id} style={styles.card}>
              <View style={styles.row}>
                <Avatar emoji={row.avatar_emoji} />
                <View style={styles.flex}>
                  <Text style={styles.name}>{row.display_name}</Text>
                  <Text style={styles.meta}>@{row.username} wants to be friends</Text>
                </View>
              </View>
              <View style={styles.row}>
                <Button title="Accept" style={styles.flex} onPress={() => respond(row, true)} />
                <Button title="Decline" variant="ghost" style={styles.flex} onPress={() => respond(row, false)} />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle>Friends</SectionTitle>
        {friends.length === 0 ? (
          <Empty title="No friends yet" body="After someone scans your code (or you scan theirs), send them a friend request." />
        ) : (
          friends.map((row) => (
            <Card key={row.user_id} style={styles.card} onPress={() => router.push(`/user/${row.user_id}`)}>
              <View style={styles.row}>
                <Avatar emoji={row.avatar_emoji} />
                <View style={styles.flex}>
                  <Text style={styles.name}>{row.display_name}</Text>
                  <Text style={styles.meta}>@{row.username}</Text>
                </View>
                <View style={styles.points}>
                  <Text style={styles.pointsValue}>{row.total_points ?? 0}</Text>
                  <Text style={styles.meta}>pts</Text>
                </View>
              </View>
              <View style={styles.stats}>
                <Text style={styles.stat}>✅ {row.completed_count ?? 0} completed</Text>
                <Text style={styles.stat}>
                  {row.top_category_name ?? 'No favorite yet'}
                </Text>
                <Text style={styles.stat}>🤝 {row.connections_count ?? 0} connections</Text>
              </View>
            </Card>
          ))
        )}
      </View>

      {outgoing.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle>Waiting on them</SectionTitle>
          {outgoing.map((row) => (
            <Card key={row.user_id} style={[styles.card, styles.row]}>
              <Avatar emoji={row.avatar_emoji} />
              <Text style={[styles.name, styles.flex]}>{row.display_name}</Text>
              <Text style={styles.meta}>Request sent</Text>
            </Card>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: space.lg, gap: space.xl, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  section: { gap: space.md },
  card: { gap: space.md },
  challenge: { borderLeftWidth: 3, borderLeftColor: colors.ember },
  challengeTitle: { fontSize: 17, fontWeight: '700', color: colors.ink, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { fontSize: 16, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 13, color: colors.muted },
  points: { alignItems: 'center' },
  pointsValue: { fontFamily: displayFont, fontSize: 24, lineHeight: 28, color: colors.primary },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stat: { fontSize: 13, color: colors.ink, fontWeight: '600' },
});
