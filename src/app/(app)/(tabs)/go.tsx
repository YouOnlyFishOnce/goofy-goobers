import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';

import { ObjectiveCard } from '@/components/ObjectiveCard';
import { Badge, Button, Card, Chip, Empty, ErrorText, Header, IconButton, Loading, Screen, SectionTitle } from '@/components/ui';
import {
  getCurrentAttempt,
  getMixEpoch,
  getPreferences,
  getStats,
  listCategories,
  listObjectives,
  setObjectivePreference,
  type Preferences,
} from '@/lib/api';
import { pickAssortment } from '@/lib/assortment';
import { useMe } from '@/lib/auth';
import { readMix, writeMix } from '@/lib/mixStore';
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
    const [objectives, categories, preferences, current, stats, mixEpoch] = await Promise.all([
      listObjectives(),
      listCategories(),
      getPreferences(),
      getCurrentAttempt(userId),
      getStats(userId),
      getMixEpoch(userId),
    ]);
    return { objectives, categories, preferences, current, topCategory: stats?.top_category ?? null, mixEpoch };
  }, [userId]);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>('recommended');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Saving or hiding from this list must not reorder or drop cards under the user's finger,
  // so ranking uses the preferences as they were when the list inputs last changed.
  const listKey = [data?.objectives, query, category, sort, favoritesOnly, showHidden];
  const [ranked, setRanked] = useState({ key: listKey, prefs: data?.preferences.objectives });
  if (data && (!ranked.prefs || listKey.some((v, i) => v !== ranked.key[i]))) {
    setRanked({ key: listKey, prefs: data.preferences.objectives });
  }
  // With no search, filter or sort applied, the list is a random mix picked for this user
  // that grows 20 at a time; any filter switches to browsing every matching objective.
  const browsingMix = !query.trim() && !category && sort === 'recommended' && !favoritesOnly && !showHidden;
  const [mix, setMix] = useState<{ epoch?: string; ids: string[] }>({ ids: [] });
  const mixPool = (exclude: Set<string>) => {
    if (!data) return [];
    const prefs = data.preferences;
    return data.objectives.filter((o) => prefs.objectives[o.id] !== 'hidden' && !exclude.has(o.id));
  };
  const pickMore = (exclude: Set<string>) => {
    if (!data) return [];
    const prefs = data.preferences;
    return pickAssortment(mixPool(exclude), {
      isPreferred: (o) => prefs.objectives[o.id] === 'favorite' || prefs.categories.includes(o.category),
      topCategory: data.topCategory,
    }).map((o) => o.id);
  };
  if (data && mix.epoch !== data.mixEpoch) {
    const ids = readMix(userId, data.mixEpoch) ?? pickMore(new Set());
    writeMix(userId, data.mixEpoch, ids);
    setMix({ epoch: data.mixEpoch, ids });
  }
  const mixRemaining = data ? mixPool(new Set(mix.ids)).length : 0;
  const findMore = () => {
    if (!data) return;
    const ids = [...mix.ids, ...pickMore(new Set(mix.ids))];
    writeMix(userId, data.mixEpoch, ids);
    setMix({ ...mix, ids });
  };

  const activeFilters = (category ? 1 : 0) + (sort !== 'recommended' ? 1 : 0) + (favoritesOnly ? 1 : 0) + (showHidden ? 1 : 0);

  const categoriesBySlug = useMemo(
    () => Object.fromEntries((data?.categories ?? []).map((c) => [c.slug, c])),
    [data?.categories],
  );

  const visible = useMemo(() => {
    if (!data || !ranked.prefs) return [];
    if (browsingMix) {
      const byId = new Map(data.objectives.map((o) => [o.id, o]));
      return mix.ids.flatMap((id) => (ranked.prefs?.[id] === 'hidden' ? [] : (byId.get(id) ?? [])));
    }
    const prefs = ranked.prefs;
    const q = query.trim().toLowerCase();
    const score = (o: Objective) =>
      (prefs[o.id] === 'favorite' ? 2 : 0) + (data.preferences.categories.includes(o.category) ? 1 : 0);

    const list = data.objectives.filter((o) => {
      const pref = prefs[o.id];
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
  }, [data, ranked.prefs, browsingMix, mix.ids, query, category, sort, favoritesOnly, showHidden]);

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
        big
        title="Objectives"
        left={
          <IconButton label="Objective preferences" onPress={() => router.push('/preferences')}>
            <Ionicons name="options-outline" size={22} color={colors.ink} />
          </IconButton>
        }
        right={
          <IconButton label="Scan a goober's code" onPress={() => router.push('/scan')}>
            <Ionicons name="scan-outline" size={22} color={colors.ink} />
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
                  <View style={styles.flex}>
                    <Text style={styles.currentTitle}>{current.objective.title}</Text>
                    <Text style={styles.currentMeta}>Started {timeAgo(current.started_at)}</Text>
                  </View>
                  <Badge label="In progress" />
                </View>
                <Button
                  title="Show my code"
                  icon={<Ionicons name="qr-code-outline" size={18} color={colors.onPrimary} />}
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
                icon={<Ionicons name="scan-outline" size={18} color={colors.accent} />}
                onPress={() => router.push('/scan')}
              />
              <Button
                title="History"
                variant="secondary"
                style={styles.flex}
                icon={<Ionicons name="time-outline" size={18} color={colors.accent} />}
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
              <Pressable
                onPress={() => setFiltersOpen(!filtersOpen)}
                role="button"
                aria-expanded={filtersOpen}
                aria-label="Filters"
                hitSlop={6}
                style={({ pressed }) => [styles.filterToggle, pressed && styles.pressed]}
              >
                <Text style={styles.filterLabel}>Filters{activeFilters ? ` · ${activeFilters}` : ''}</Text>
                <Ionicons name={filtersOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.accent} />
              </Pressable>
            </View>
            {filtersOpen ? (
              <View style={styles.filters}>
                <Text style={styles.filterHeading}>Category -</Text>
                <View style={styles.chips}>
                  <Chip label="All" selected={category === null} onPress={() => setCategory(null)} />
                  {(data?.categories ?? []).map((c) => (
                    <Chip
                      key={c.slug}
                      label={c.name}
                      selected={category === c.slug}
                      onPress={() => setCategory(category === c.slug ? null : c.slug)}
                    />
                  ))}
                </View>
                <Text style={styles.filterHeading}>Sort -</Text>
                <View style={styles.chips}>
                  {(Object.keys(SORTS) as Sort[]).map((s) => (
                    <Chip key={s} label={SORTS[s]} selected={sort === s} onPress={() => setSort(s)} />
                  ))}
                </View>
                <Text style={styles.filterHeading}>Show -</Text>
                <View style={styles.chips}>
                  <Chip label="Saved only" selected={favoritesOnly} onPress={() => setFavoritesOnly(!favoritesOnly)} />
                  <Chip label="Hidden" selected={showHidden} onPress={() => setShowHidden(!showHidden)} />
                </View>
                {activeFilters ? (
                  <Pressable
                    onPress={() => {
                      setCategory(null);
                      setSort('recommended');
                      setFavoritesOnly(false);
                      setShowHidden(false);
                    }}
                    role="button"
                    style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
                  >
                    <Text style={styles.clearLabel}>Clear filters</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
            {browsingMix && visible.length ? (
              <Text style={styles.mixNote}>A random mix picked for you. Search, filter or sort to see everything.</Text>
            ) : null}
          </View>
        }
        ListFooterComponent={
          browsingMix && visible.length ? (
            <View style={styles.footer}>
              {mixRemaining ? (
                <Button
                  title="Find more objectives"
                  variant="secondary"
                  icon={<Ionicons name="shuffle" size={18} color={colors.accent} />}
                  onPress={findMore}
                />
              ) : (
                <Text style={styles.mixNote}>That's every objective. Filter or sort to browse them differently.</Text>
              )}
            </View>
          ) : undefined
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
        ListEmptyComponent={<Empty title="No objectives match" body="Try another category or clear your filters." />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: space.lg, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  headerBlock: { gap: space.md, marginBottom: space.md },
  current: { gap: space.md, borderLeftColor: colors.primary, borderLeftWidth: 3 },
  currentRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  currentTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  currentMeta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  noCurrent: { borderStyle: 'dashed' },
  noCurrentText: { color: colors.muted },
  actions: { flexDirection: 'row', gap: space.md },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.ink,
  },
  searchInput: { flex: 1, minHeight: 44, fontSize: 15, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  filterToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: space.sm, paddingLeft: space.sm },
  filterLabel: { fontSize: 13, fontWeight: '700', color: colors.accent },
  filters: { gap: space.sm, paddingBottom: space.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  filterHeading: { fontSize: 12, fontWeight: '700', color: colors.ink, marginTop: space.xs },
  clear: { alignSelf: 'flex-start', paddingVertical: space.xs },
  clearLabel: { fontSize: 13, fontWeight: '700', color: colors.muted, textDecorationLine: 'underline' },
  pressed: { opacity: 0.6 },
  mixNote: { fontSize: 13, color: colors.muted },
  footer: { marginTop: space.lg, gap: space.sm },
});
