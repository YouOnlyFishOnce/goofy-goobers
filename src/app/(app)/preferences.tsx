import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Button, Card, ErrorText, Loading, SectionTitle } from '@/components/ui';
import { getPreferences, listCategories, listObjectives, setCategoryPreference, setObjectivePreference } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { useLoad } from '@/lib/useLoad';
import { colors, space } from '@/theme';

// react-native-web colours the "on" thumb from this prop, which React Native's types don't list.
const webThumb = Platform.OS === 'web' ? { activeThumbColor: colors.surface } : {};

export default function PreferencesScreen() {
  const { userId } = useMe();
  const { data, error, loading, setData } = useLoad(async () => {
    const [categories, preferences, objectives] = await Promise.all([listCategories(), getPreferences(), listObjectives()]);
    return { categories, preferences, objectives };
  }, [userId]);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading) return <Loading />;
  if (!data) return <ErrorText message={error} />;

  const toggleCategory = async (slug: string, on: boolean) => {
    const withCategory = (current: typeof data, include: boolean) => ({
      ...current,
      preferences: {
        ...current.preferences,
        categories: include
          ? [...current.preferences.categories.filter((c) => c !== slug), slug]
          : current.preferences.categories.filter((c) => c !== slug),
      },
    });
    setData((current) => (current ? withCategory(current, on) : current));
    try {
      setActionError(null);
      await setCategoryPreference(userId, slug, on);
    } catch (e) {
      setData((current) => (current ? withCategory(current, !on) : current));
      setActionError(e instanceof Error ? e.message : String(e));
    }
  };

  const unhide = async (objectiveId: string) => {
    const objectives = { ...data.preferences.objectives };
    delete objectives[objectiveId];
    setData({ ...data, preferences: { ...data.preferences, objectives } });
    try {
      setActionError(null);
      await setObjectivePreference(userId, objectiveId, null);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    }
  };

  const hidden = data.objectives.filter((o) => data.preferences.objectives[o.id] === 'hidden');

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <ErrorText message={actionError} />
      <View style={styles.section}>
        <SectionTitle>Categories you like</SectionTitle>
        <Text style={styles.help}>Objectives in these categories show up first under “For you”.</Text>
        <Card style={styles.list}>
          {data.categories.map((c) => (
            <View key={c.slug} style={styles.row}>
              <Text style={styles.label}>{c.name}</Text>
              <Switch
                value={data.preferences.categories.includes(c.slug)}
                onValueChange={(on) => toggleCategory(c.slug, on)}
                trackColor={{ true: colors.primary, false: colors.border }}
                thumbColor={colors.surface}
                {...webThumb}
              />
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle>Hidden objectives</SectionTitle>
        {hidden.length === 0 ? (
          <Text style={styles.help}>You haven't hidden anything. Hide objectives from their detail page.</Text>
        ) : (
          <Card style={styles.list}>
            {hidden.map((o) => (
              <View key={o.id} style={styles.row}>
                <Text style={styles.label}>{o.title}</Text>
                <Button title="Unhide" variant="secondary" onPress={() => unhide(o.id)} />
              </View>
            ))}
          </Card>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.xl, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  section: { gap: space.md },
  help: { color: colors.muted, fontSize: 14 },
  list: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  label: { flex: 1, fontSize: 15, color: colors.ink },
});
