import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { ObjectiveCard } from '@/components/ObjectiveCard';
import { Button, Card, ErrorText, Field, Loading, SectionTitle } from '@/components/ui';
import { getScoringConfig, listCategories, listObjectives, updateScoringConfig } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { canManageObjectives, isAdmin } from '@/lib/roles';
import type { ScoringConfig } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { colors, space } from '@/theme';

const CONFIG_FIELDS: { key: keyof ScoringConfig; label: string }[] = [
  { key: 'goober_doer_multiplier', label: 'Doer multiplier (goober scan)' },
  { key: 'scanner_multiplier', label: 'Scanner multiplier' },
  { key: 'together_multiplier', label: 'Together multiplier (each)' },
  { key: 'token_ttl_minutes', label: 'QR code lifetime (minutes)' },
  { key: 'pair_cooldown_hours', label: 'Same pair + objective cooldown (hours)' },
];

export default function Admin() {
  const { userId, profile } = useMe();
  const admin = isAdmin(profile?.role);
  const { data, error, loading, setData } = useLoad(async () => {
    const [objectives, categories, config] = await Promise.all([
      listObjectives(),
      listCategories(),
      admin ? getScoringConfig() : null,
    ]);
    return { objectives, categories, config };
  }, [userId, admin]);
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (profile && !canManageObjectives(profile.role)) return <Redirect href="/home" />;
  if (loading) return <Loading />;
  if (!data) return <ErrorText message={error} />;

  const { config } = data;
  const categoriesBySlug = Object.fromEntries(data.categories.map((c) => [c.slug, c]));

  const saveConfig = async () => {
    if (!draft) return;
    setSaving(true);
    setSaveError(null);
    try {
      const patch = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, Number(v)])) as Partial<ScoringConfig>;
      const config = await updateScoringConfig(patch);
      setData({ ...data, config });
      setDraft(null);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FlatList
      data={data.objectives}
      keyExtractor={(o) => o.id}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <Button title="New objective" onPress={() => router.push('/admin/new')} />
          {admin ? (
            <View style={styles.row}>
              <Button title="Categories" variant="secondary" style={styles.flex} onPress={() => router.push('/admin/categories')} />
              <Button title="Users" variant="secondary" style={styles.flex} onPress={() => router.push('/admin/users')} />
            </View>
          ) : null}
          {config ? (
            <>
              <SectionTitle>Scoring</SectionTitle>
              <Card style={styles.config}>
                {CONFIG_FIELDS.map(({ key, label }) => (
                  <Field
                    key={key}
                    label={label}
                    keyboardType="decimal-pad"
                    value={draft?.[key] ?? String(config[key])}
                    onChangeText={(v) => setDraft({ ...(draft ?? {}), [key]: v })}
                  />
                ))}
                <Text style={styles.help}>
                  Multipliers apply to an objective's base points. The doer always earns more than base when a goober scans.
                </Text>
                <ErrorText message={saveError} />
                <Button title="Save scoring" variant="secondary" disabled={!draft} loading={saving} onPress={saveConfig} />
              </Card>
            </>
          ) : null}
          <SectionTitle>All objectives ({data.objectives.length})</SectionTitle>
        </View>
      }
      renderItem={({ item }) => (
        <ObjectiveCard
          objective={item}
          category={categoriesBySlug[item.category]}
          onPress={() => router.push(`/admin/${item.id}`)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  header: { gap: space.md, marginBottom: space.md },
  config: { gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
  help: { color: colors.muted, fontSize: 13 },
});
