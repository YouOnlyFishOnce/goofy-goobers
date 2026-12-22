import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FriendAction } from '@/components/FriendAction';
import { StatGrid } from '@/components/StatGrid';
import { Avatar, Button, Card, ErrorText, Loading } from '@/components/ui';
import { getFriendship, getProfile, getStats, removeFriend } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { useLoad } from '@/lib/useLoad';
import { colors, space } from '@/theme';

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
        <Avatar emoji={profile.avatar_emoji} size={80} />
        <Text style={styles.name}>{profile.display_name}</Text>
        <Text style={styles.meta}>@{profile.username}</Text>
      </View>

      {stats ? (
        <>
          <Card style={styles.points}>
            <Text style={styles.pointsValue}>{stats.total_points}</Text>
            <Text style={styles.pointsLabel}>total points</Text>
          </Card>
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
  hero: { alignItems: 'center', gap: space.xs },
  name: { fontSize: 24, fontWeight: '900', color: colors.ink, marginTop: space.sm },
  meta: { color: colors.muted, fontWeight: '600', textAlign: 'center' },
  points: { alignItems: 'center', backgroundColor: colors.accent, borderColor: colors.accent },
  pointsValue: { fontSize: 40, fontWeight: '900', color: '#fff' },
  pointsLabel: { color: '#fff', fontWeight: '700' },
  row: { flexDirection: 'row', gap: space.md },
});
