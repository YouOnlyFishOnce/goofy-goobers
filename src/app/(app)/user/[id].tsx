import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ChallengeCard } from '@/components/ChallengeCard';
import { FriendAction } from '@/components/FriendAction';
import { StatGrid } from '@/components/StatGrid';
import { Avatar, Button, Card, ErrorText, Loading, Meta, PointsBlock, SectionTitle } from '@/components/ui';
import {
  getFriendship,
  getOpenChallengesFrom,
  getProfile,
  getStats,
  removeFriend,
  respondChallenge,
  type IncomingChallenge,
} from '@/lib/api';
import { useMe } from '@/lib/auth';
import { useLoad } from '@/lib/useLoad';
import { colors, fonts, space, displayType } from '@/theme';

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useMe();
  const { data, error, loading, reload } = useLoad(async () => {
    const [profile, friendship, challenges] = await Promise.all([
      getProfile(id),
      getFriendship(userId, id),
      id === userId ? Promise.resolve([]) : getOpenChallengesFrom(userId, id),
    ]);
    const stats = await getStats(id).catch(() => null);
    return { profile, friendship, stats, challenges };
  }, [id, userId]);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading) return <Loading />;
  if (!data) return <ErrorText message={error} />;
  const { profile, friendship, stats, challenges } = data;

  const unfriend = async () => {
    try {
      await removeFriend(id);
      setConfirmRemove(false);
      reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    }
  };

  const answer = async (challenge: IncomingChallenge, accept: boolean) => {
    setActionError(null);
    try {
      if (accept && challenge.status === 'pending') await respondChallenge(challenge.id, true);
      if (!accept) await respondChallenge(challenge.id, false);
      if (accept) router.push(`/objective/${challenge.objective_id}`);
      else reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Meta label="Goober" value={`@${profile.username}`} />
          <Avatar path={profile.avatar_path} size={44} />
        </View>
        <Text style={styles.name} numberOfLines={2} adjustsFontSizeToFit>
          {profile.display_name}
        </Text>
      </View>

      {stats ? (
        <>
          <PointsBlock value={stats.total_points} />
          <StatGrid stats={stats} />
        </>
      ) : (
        <Card>
          <Text style={styles.meta}>Scan each other's objectives and become friends to see their stats.</Text>
        </Card>
      )}

      {challenges.length ? (
        <View style={styles.section}>
          <SectionTitle>Their challenges for you</SectionTitle>
          {challenges.map((c) => (
            <ChallengeCard key={c.id} challenge={c} onTake={() => answer(c, true)} onWaive={() => answer(c, false)} />
          ))}
        </View>
      ) : null}

      {id !== userId ? <FriendAction meId={userId} otherId={id} otherName={profile.display_name} /> : null}
      <ErrorText message={actionError} />

      {friendship?.status === 'accepted' ? (
        confirmRemove ? (
          <View style={styles.row}>
            <Button title="Keep" variant="secondary" style={styles.flex} onPress={() => setConfirmRemove(false)} />
            <Button title="Unfriend" variant="danger" style={styles.flex} onPress={unfriend} />
          </View>
        ) : (
          <Button title="Remove friend" variant="ghost" onPress={() => setConfirmRemove(true)} />
        )
      ) : null}

      {id === userId ? <Button title="Go to my profile" variant="secondary" onPress={() => router.navigate('/profile')} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  hero: { gap: space.md, paddingTop: space.md },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { ...fonts.display, ...displayType(56), textTransform: 'lowercase' },
  meta: { color: colors.muted },
  row: { flexDirection: 'row', gap: space.md },
  section: { gap: space.md },
});
