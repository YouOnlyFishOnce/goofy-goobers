import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { FeedItem } from '@/components/FeedItem';
import { Button, Empty, ErrorText, Header, IconButton, Loading, Screen } from '@/components/ui';
import { getFeed } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { plural } from '@/lib/format';
import { useLoad } from '@/lib/useLoad';
import { colors, radius, space } from '@/theme';

export default function Home() {
  const { userId } = useMe();
  const { data, error, loading, refreshing, reload } = useLoad(() => getFeed(), [userId]);

  const feed = data ?? [];
  const mine = feed.find((a) => a.user_id === userId && a.status === 'in_progress');
  const othersInProgress = feed.filter((a) => a.user_id !== userId && a.status === 'in_progress').length;

  return (
    <Screen>
      <Header
        big
        title="Goofy Goobers"
        right={
          <IconButton label="Friends" onPress={() => router.push('/friends')}>
            <Ionicons name="people" size={22} color={colors.ink} />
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
                  <Text style={styles.noticeEmoji}>⏳</Text>
                  <View style={styles.flex}>
                    <Text style={styles.noticeTitle}>You're on: {mine.objective.title}</Text>
                    <Text style={styles.noticeBody}>Tap to show your code to whoever saw you do it.</Text>
                  </View>
                  <Ionicons name="qr-code" size={24} color={colors.warning} />
                </Pressable>
              ) : null}
              {othersInProgress > 0 ? (
                <View style={[styles.notice, styles.noticeSoft]}>
                  <Text style={styles.noticeEmoji}>👀</Text>
                  <Text style={[styles.noticeTitle, styles.flex]}>
                    {plural(othersInProgress, 'friend is', 'friends are')} mid-objective. Go vouch for them!
                  </Text>
                </View>
              ) : null}
            </View>
          }
          ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
          renderItem={({ item }) => <FeedItem item={item} meId={userId} />}
          ListEmptyComponent={
            <Empty emoji="🌱" title="Your feed is empty" body="Start an objective, or scan a friend to see activity here.">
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
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warning,
  },
  noticeSoft: { backgroundColor: colors.accentSoft, borderColor: colors.accentSoft },
  noticeEmoji: { fontSize: 24 },
  noticeTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  noticeBody: { fontSize: 13, color: colors.muted, marginTop: 2 },
  emptyButton: { marginTop: space.md },
});
