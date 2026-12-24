import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ChallengeFriends } from '@/components/ChallengeFriends';
import { FriendCollage } from '@/components/FriendCollage';
import { PointsBreakdown } from '@/components/PointsBreakdown';
import { Button, Card, ErrorText, Loading, Meta } from '@/components/ui';
import {
  getCurrentAttempt,
  getFriendCompletions,
  getObjective,
  getPreferences,
  getScoringConfig,
  listCategories,
  setObjectivePreference,
  startObjective,
} from '@/lib/api';
import { useMe } from '@/lib/auth';
import type { ObjectivePref } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { colors, fonts, radius, space, displayType } from '@/theme';

export default function ObjectiveDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useMe();
  const { data, error, loading, setData } = useLoad(async () => {
    const [objective, categories, preferences, current, config, friendCompletions] = await Promise.all([
      getObjective(id),
      listCategories(),
      getPreferences(),
      getCurrentAttempt(userId),
      getScoringConfig(),
      getFriendCompletions(id),
    ]);
    return {
      objective,
      category: categories.find((c) => c.slug === objective.category),
      preference: preferences.objectives[id] as ObjectivePref | undefined,
      current,
      config,
      friendCompletions,
    };
  }, [id, userId]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading) return <Loading />;
  if (!data) return <ErrorText message={error} />;

  const { objective, category, preference, current, config, friendCompletions } = data;
  const busyElsewhere = current && current.objective_id !== objective.id;

  const start = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const attempt = await startObjective(objective.id);
      router.replace(`/attempt/${attempt.id}`);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const setPref = async (next: ObjectivePref | null) => {
    setActionError(null);
    setData({ ...data, preference: next ?? undefined });
    try {
      await setObjectivePreference(userId, objective.id, next);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.metaRow}>
          <Meta label="Category" value={category?.name ?? objective.category} />
          <Meta label="Base" value={`${objective.base_points} points`} />
          <View style={styles.prefs}>
            <PrefToggle
              icon="bookmark"
              label={preference === 'favorite' ? 'Saved' : 'Save'}
              active={preference === 'favorite'}
              onPress={() => setPref(preference === 'favorite' ? null : 'favorite')}
            />
            <PrefToggle
              icon="eye-off"
              label={preference === 'hidden' ? 'Hidden' : 'Hide'}
              active={preference === 'hidden'}
              onPress={() => setPref(preference === 'hidden' ? null : 'hidden')}
            />
          </View>
        </View>
        <Text style={styles.title}>{objective.title}</Text>
      </View>
      {objective.description ? <Text style={styles.description}>{objective.description}</Text> : null}

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>How to finish</Text>
        <Text style={styles.body}>
          Start it, do it, then have someone scan your code to vouch for you. Points depend on who scans:
        </Text>
        <PointsBreakdown base={objective.base_points} config={config} />
      </Card>

      <ErrorText message={actionError ?? error} />

      {current?.objective_id === objective.id ? (
        <Button title="Show my code" onPress={() => router.push(`/attempt/${current.id}`)} />
      ) : busyElsewhere ? (
        <Card style={styles.card}>
          <Text style={styles.body}>You're already working on “{current.objective.title}”. Finish or drop it first.</Text>
          <Button title="Go to current objective" variant="secondary" onPress={() => router.push(`/attempt/${current.id}`)} />
        </Card>
      ) : (
        <Button title="Start objective" onPress={start} loading={busy} disabled={!objective.is_active} />
      )}

      {objective.is_active ? <ChallengeFriends userId={userId} objectiveId={objective.id} /> : null}

      <View style={styles.friends}>
        <Text style={styles.friendsTitle}>
          Done by friends -{friendCompletions.length ? ` ${friendCompletions.length}` : ''}
        </Text>
        <FriendCollage completions={friendCompletions} objectiveTitle={objective.title} />
      </View>
    </ScrollView>
  );
}

function PrefToggle({
  icon,
  label,
  active,
  onPress,
}: {
  icon: 'bookmark' | 'eye-off';
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      role="button"
      aria-label={label}
      aria-pressed={active}
      hitSlop={6}
      style={({ pressed }) => [styles.pref, active && styles.prefActive, pressed && styles.prefPressed]}
    >
      <Ionicons name={`${icon}-outline`} size={16} color={active ? colors.onPrimary : colors.accent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  hero: { gap: space.lg, paddingTop: space.md },
  metaRow: { flexDirection: 'row', gap: space.xxl, alignItems: 'flex-start' },
  prefs: { flexDirection: 'row', gap: space.sm, marginLeft: 'auto' },
  pref: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: radius.sm,
  },
  prefActive: { backgroundColor: colors.accent },
  prefPressed: { opacity: 0.6 },
  title: { ...fonts.display, ...displayType(52), textTransform: 'lowercase' },
  description: { fontSize: 17, lineHeight: 24, color: colors.ink },
  card: { gap: space.md },
  friends: { gap: space.sm, marginTop: space.sm },
  friendsTitle: { fontSize: 12, fontWeight: '700', color: colors.ink },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  body: { color: colors.ink, fontSize: 15 },
});
