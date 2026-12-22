import { useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { FeedItem } from '@/components/FeedItem';
import { Chip, Empty, ErrorText, Loading } from '@/components/ui';
import { getHistory } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { useLoad } from '@/lib/useLoad';
import { colors, space } from '@/theme';

const FILTERS = {
  all: 'All',
  completed: 'Completed',
  scanned: 'I vouched',
  abandoned: 'Dropped',
} as const;
type Filter = keyof typeof FILTERS;

export default function History() {
  const { userId } = useMe();
  const { data, error, loading, refreshing, reload } = useLoad(() => getHistory(userId), [userId]);
  const [filter, setFilter] = useState<Filter>('all');

  if (loading) return <Loading />;

  const items = (data ?? []).filter((a) => {
    switch (filter) {
      case 'completed':
        return a.status === 'completed' && a.user_id === userId;
      case 'scanned':
        return a.scanner_id === userId;
      case 'abandoned':
        return a.status === 'abandoned';
      default:
        return true;
    }
  });

  return (
    <FlatList
      data={items}
      keyExtractor={(a) => a.id}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.primary} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <ErrorText message={error} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {(Object.keys(FILTERS) as Filter[]).map((f) => (
              <Chip key={f} label={FILTERS[f]} selected={filter === f} onPress={() => setFilter(f)} />
            ))}
          </ScrollView>
        </View>
      }
      ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
      renderItem={({ item }) => <FeedItem item={item} meId={userId} />}
      ListEmptyComponent={<Empty emoji="📜" title="Nothing here yet" body="Finished and dropped objectives show up here." />}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  header: { gap: space.md, marginBottom: space.md },
  chips: { gap: space.sm },
});
