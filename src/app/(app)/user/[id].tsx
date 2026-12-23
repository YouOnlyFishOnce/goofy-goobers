import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FriendAction } from '@/components/FriendAction';
import { StatGrid } from '@/components/StatGrid';
import { Avatar, Button, Card, ErrorText, Loading, Meta } from '@/components/ui';
import { getFriendship, getProfile, getStats, removeFriend } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { useLoad } from '@/lib/useLoad';
import { colors, displayFont, fonts, space } from '@/theme';

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useMe();
  const { data, error, loading, reload } = useLoad(async () => {
    const [profile, friendship] = await Promise.all([getProfile(id), getFriendship(userId, id)]);
    const stats = await getStats(id).catch(() => null);
    return { profile, friendship, stats };
  }, [id, userId]);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading) return <Loading />;
  if (!data) return <ErrorText message={error} />;
  const { profile, friendship, stats } = data;

  const unfriend = async () => {
    try {
      await removeFriend(id);
      setConfirmRemove(false);
      reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Meta label="Goober" value={`@${profile.username}`} />
          <Avatar emoji={profile.avatar_emoji} size={44} />
        </View>
        <Text style={styles.name} numberOfLines={2} adjustsFontSizeToFit>
          {profile.display_name}
        </Text>
      </View>

      {stats ? (
        <>
          <View style={styles.points}>
            <Text style={styles.pointsLabel}>Total points</Text>
            <Text style={styles.pointsValue}>{stats.total_points}</Text>
          </View>
          <StatGrid stats={stats} />
        </>
      ) : (
        <Card>
          <Text style={styles.meta}>Scan each other's objectives and become friends to see their stats.</Text>
        </Card>
      )}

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
  name: { ...fonts.display, fontSize: 56, lineHeight: 62, textTransform: 'lowercase' },
  meta: { color: colors.muted },
  points: { backgroundColor: colors.primary, padding: space.lg, paddingTop: space.xl },
  pointsValue: { fontFamily: displayFont, fontSize: 64, lineHeight: 72, color: colors.onPrimary },
  pointsLabel: { color: colors.onPrimary, fontWeight: '700', fontSize: 12 },
  row: { flexDirection: 'row', gap: space.md },
});
