import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ObjectiveCard } from '@/components/ObjectiveCard';
import { Badge, Button, Card, Chip, Empty, ErrorText, Header, IconButton, Loading, Screen, SectionTitle } from '@/components/ui';
import {
  getCurrentAttempt,
  getPreferences,
  listCategories,
  listObjectives,
  setObjectivePreference,
  type Preferences,
} from '@/lib/api';
import { useMe } from '@/lib/auth';
import { timeAgo } from '@/lib/format';
import type { Objective } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { colors, radius, space } from '@/theme';

const SORTS = {
  recommended: 'For you',
  points_desc: 'Most points',
  points_asc: 'Fewest points',
  title: 'A–Z',
  newest: 'Newest',
} as const;
type Sort = keyof typeof SORTS;

export default function Go() {
  const { userId } = useMe();
  const { data, error, loading, refreshing, reload, setData } = useLoad(async () => {
    const [objectives, categories, preferences, current] = await Promise.all([
      listObjectives(),
      listCategories(),
      getPreferences(),
      getCurrentAttempt(userId),
    ]);
    return { objectives, categories, preferences, current };
  }, [userId]);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>('recommended');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const categoriesBySlug = useMemo(
    () => Object.fromEntries((data?.categories ?? []).map((c) => [c.slug, c])),
    [data?.categories],
  );

  const visible = useMemo(() => {
    if (!data) return [];
    const prefs = data.preferences;
    const q = query.trim().toLowerCase();
    const score = (o: Objective) =>
      (prefs.objectives[o.id] === 'favorite' ? 2 : 0) + (prefs.categories.includes(o.category) ? 1 : 0);

    const list = data.objectives.filter((o) => {
      const pref = prefs.objectives[o.id];
      if (pref === 'hidden' && !showHidden) return false;
      if (favoritesOnly && pref !== 'favorite') return false;
      if (category && o.category !== category) return false;
      if (q && !`${o.title} ${o.description}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const sorters: Record<Sort, (a: Objective, b: Objective) => number> = {
      recommended: (a, b) => score(b) - score(a) || b.base_points - a.base_points || a.title.localeCompare(b.title),
      points_desc: (a, b) => b.base_points - a.base_points,
      points_asc: (a, b) => a.base_points - b.base_points,
      title: (a, b) => a.title.localeCompare(b.title),
      newest: (a, b) => b.created_at.localeCompare(a.created_at),
    };
    return [...list].sort(sorters[sort]);
  }, [data, query, category, sort, favoritesOnly, showHidden]);

  const toggleFavorite = async (objectiveId: string) => {
    if (!data) return;
    const next = data.preferences.objectives[objectiveId] === 'favorite' ? null : 'favorite';
    const objectives = { ...data.preferences.objectives };
    if (next) objectives[objectiveId] = next;
    else delete objectives[objectiveId];
    const preferences: Preferences = { ...data.preferences, objectives };
    setData({ ...data, preferences });
    try {
      setActionError(null);
      await setObjectivePreference(userId, objectiveId, next);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
      reload();
    }
  };

  if (loading) return <Loading />;

  const current = data?.current;

  return (
    <Screen>
      <Header
        title="Objectives"
        left={
          <IconButton label="Objective preferences" onPress={() => router.push('/preferences')}>
            <Ionicons name="options" size={22} color={colors.ink} />
          </IconButton>
        }
        right={
          <IconButton label="Scan a goober's code" onPress={() => router.push('/scan')}>
            <Ionicons name="scan" size={22} color={colors.ink} />
          </IconButton>
        }
      />
      <FlatList
        data={visible}
        keyExtractor={(o) => o.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.primary} />}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <ErrorText message={error ?? actionError} />
            <SectionTitle>Current objective</SectionTitle>
            {current ? (
              <Card onPress={() => router.push(`/attempt/${current.id}`)} style={styles.current}>
                <View style={styles.currentRow}>
                  <Text style={styles.currentEmoji}>{current.objective.category_info?.emoji ?? '⭐'}</Text>
                  <View style={styles.flex}>
                    <Text style={styles.currentTitle}>{current.objective.title}</Text>
                    <Text style={styles.currentMeta}>Started {timeAgo(current.started_at)}</Text>
                  </View>
                  <Badge label="In progress" tone="warning" />
                </View>
                <Button
                  title="Show my code"
                  icon={<Ionicons name="qr-code" size={18} color="#fff" />}
                  onPress={() => router.push(`/attempt/${current.id}`)}
                />
              </Card>
            ) : (
              <Card style={styles.noCurrent}>
                <Text style={styles.noCurrentText}>Nothing in progress. Pick an objective below to start.</Text>
              </Card>
            )}
            <View style={styles.actions}>
              <Button
                title="Scan a code"
                variant="secondary"
                style={styles.flex}
                icon={<Ionicons name="scan" size={18} color={colors.accent} />}
                onPress={() => router.push('/scan')}
              />
              <Button
                title="Past objectives"
                variant="secondary"
                style={styles.flex}
                icon={<Ionicons name="time" size={18} color={colors.accent} />}
                onPress={() => router.push('/history')}
              />
            </View>

            <SectionTitle>Browse</SectionTitle>
            <View style={styles.search}>
              <Ionicons name="search" size={18} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search objectives"
                placeholderTextColor={colors.muted}
                style={styles.searchInput}
                autoCorrect={false}
              />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip label="All" selected={category === null} onPress={() => setCategory(null)} />
              {(data?.categories ?? []).map((c) => (
                <Chip
                  key={c.slug}
                  label={`${c.emoji} ${c.name}`}
                  selected={category === c.slug}
                  onPress={() => setCategory(category === c.slug ? null : c.slug)}
                />
              ))}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {(Object.keys(SORTS) as Sort[]).map((s) => (
                <Chip key={s} label={SORTS[s]} selected={sort === s} onPress={() => setSort(s)} />
              ))}
              <Chip label="★ Favorites" selected={favoritesOnly} onPress={() => setFavoritesOnly(!favoritesOnly)} />
              <Chip label="Show hidden" selected={showHidden} onPress={() => setShowHidden(!showHidden)} />
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => (
          <ObjectiveCard
            objective={item}
            category={categoriesBySlug[item.category]}
            preference={data?.preferences.objectives[item.id]}
            onPress={() => router.push(`/objective/${item.id}`)}
            onToggleFavorite={() => toggleFavorite(item.id)}
          />
        )}
        ListEmptyComponent={<Empty emoji="🔍" title="No objectives match" body="Try another category or clear your filters." />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: space.lg, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  headerBlock: { gap: space.md, marginBottom: space.md },
  current: { gap: space.md, borderColor: colors.warning, borderWidth: 2 },
  currentRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  currentEmoji: { fontSize: 32 },
  currentTitle: { fontSize: 18, fontWeight: '900', color: colors.ink },
  currentMeta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  noCurrent: { borderStyle: 'dashed' },
  noCurrentText: { color: colors.muted, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: space.md },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.lg,
  },
  searchInput: { flex: 1, minHeight: 46, fontSize: 16, color: colors.ink },
  chips: { gap: space.sm, paddingRight: space.lg },
});
