import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { FeedItem } from '@/components/FeedItem';
import { Button, Empty, ErrorText, Header, IconButton, Loading, Screen } from '@/components/ui';
import { getFeed, getFriendsNotificationCount } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { dayGroup, plural } from '@/lib/format';
import { useLoad } from '@/lib/useLoad';
import { colors, radius, space } from '@/theme';

export default function Home() {
  const { userId } = useMe();
  const { data, error, loading, refreshing, reload } = useLoad(async () => {
    const [feed, notifications] = await Promise.all([getFeed(), getFriendsNotificationCount(userId).catch(() => 0)]);
    return { feed, notifications };
  }, [userId]);

  const feed = data?.feed ?? [];
  const mine = feed.find((a) => a.user_id === userId && a.status === 'in_progress');
  const othersInProgress = feed.filter((a) => a.user_id !== userId && a.status === 'in_progress').length;

  return (
    <Screen>
      <Header
        big
        title="Goofy Goobers"
        right={
          <IconButton label="Friends" badge={data?.notifications ?? 0} onPress={() => router.push('/friends')}>
            <Ionicons name="people-outline" size={22} color={colors.ink} />
          </IconButton>
        }
      />
      {loading ? (
        <Loading />
      ) : (
        <FlatList
          data={feed}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.primary} />}
          ListHeaderComponent={
            <View style={styles.notices}>
              <ErrorText message={error} />
              {mine ? (
                <Pressable onPress={() => router.push(`/attempt/${mine.id}`)} style={styles.notice}>
                  <View style={styles.flex}>
                    <Text style={styles.noticeTitle}>You're on: {mine.objective.title}</Text>
                    <Text style={styles.noticeBody}>Tap to show your code to whoever saw you do it.</Text>
                  </View>
                  <Ionicons name="qr-code-outline" size={22} color={colors.onPrimary} />
                </Pressable>
              ) : null}
              {othersInProgress > 0 ? (
                <View style={[styles.notice, styles.noticeSoft]}>
                  <Text style={[styles.noticeTitle, styles.noticeSoftText, styles.flex]}>
                    {plural(othersInProgress, 'friend is', 'friends are')} mid-objective. Go vouch for them.
                  </Text>
                </View>
              ) : null}
            </View>
          }
          ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
          renderItem={({ item, index }) => {
            const group = dayGroup(item.completed_at ?? item.last_activity_at);
            const prev = feed[index - 1];
            const showGroup = !prev || dayGroup(prev.completed_at ?? prev.last_activity_at) !== group;
            return (
              <>
                {showGroup ? (
                  <View style={[styles.group, index > 0 && styles.groupSpaced]}>
                    <View style={styles.groupBar} />
                    <Text style={styles.groupLabel}>{group}</Text>
                    <View style={styles.groupBar} />
                  </View>
                ) : null}
                <FeedItem item={item} meId={userId} />
              </>
            );
          }}
          ListEmptyComponent={
            <Empty title="Your feed is empty" body="Start an objective, or scan a friend to see activity here.">
              <Button title="Pick an objective" onPress={() => router.navigate('/go')} style={styles.emptyButton} />
            </Empty>
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: space.lg, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  notices: { gap: space.md, marginBottom: space.md },
  group: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.sm },
  groupSpaced: { marginTop: space.md },
  groupBar: { flex: 1, height: 1, backgroundColor: colors.border },
  groupLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
  },
  noticeSoft: { backgroundColor: 'transparent', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  noticeTitle: { fontSize: 15, fontWeight: '700', color: colors.onPrimary },
  noticeBody: { fontSize: 13, color: colors.onPrimary, opacity: 0.85, marginTop: 2 },
  noticeSoftText: { color: colors.ink },
  emptyButton: { marginTop: space.md },
});
