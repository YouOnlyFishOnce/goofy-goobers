import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Button, Card, Chip, ErrorText, Field, Loading } from '@/components/ui';
import { createObjective, deleteObjective, getObjective, listCategories, updateObjective, type ObjectiveInput } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { canManageObjectives, isAdmin } from '@/lib/roles';
import { useLoad } from '@/lib/useLoad';
import { colors, space } from '@/theme';

const EMPTY: ObjectiveInput = { title: '', description: '', category: '', base_points: 10, is_active: true };

export default function EditObjective() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const { profile } = useMe();
  const { data, error, loading } = useLoad(async () => {
    const [categories, objective] = await Promise.all([listCategories(), isNew ? null : getObjective(id)]);
    return { categories, objective };
  }, [id]);
  const [form, setForm] = useState<ObjectiveInput>(EMPTY);
  const [points, setPoints] = useState('10');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    const source = data.objective ?? { ...EMPTY, category: data.categories[0]?.slug ?? '' };
    setForm({
      title: source.title,
      description: source.description,
      category: source.category,
      base_points: source.base_points,
      is_active: source.is_active,
    });
    setPoints(String(source.base_points));
  }, [data]);

  if (profile && !canManageObjectives(profile.role)) return <Redirect href="/home" />;
  if (loading) return <Loading />;
  if (!data) return <ErrorText message={error} />;

  const pointsValue = Number.parseInt(points, 10);
  const valid = form.title.trim().length >= 3 && form.category && pointsValue >= 1 && pointsValue <= 1000;

  const save = async () => {
    setSaving(true);
    setActionError(null);
    const input = { ...form, title: form.title.trim(), description: form.description.trim(), base_points: pointsValue };
    try {
      if (isNew) await createObjective(input);
      else await updateObjective(id, input);
      router.back();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setActionError(null);
    try {
      await deleteObjective(id);
      router.back();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setActionError(
        message.includes('foreign key')
          ? 'Goobers have already played this one, so it can’t be deleted. Turn off “Active” to retire it instead.'
          : message,
      );
      setConfirmDelete(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: isNew ? 'New objective' : 'Edit objective' }} />
      <Card style={styles.card}>
        <Field label="Title" value={form.title} onChangeText={(title) => setForm({ ...form, title })} maxLength={80} placeholder="Get 10 high fives" />
        <Field
          label="Description"
          value={form.description}
          onChangeText={(description) => setForm({ ...form, description })}
          maxLength={500}
          multiline
          style={styles.multiline}
        />
        <Field label="Base points (1–1000)" value={points} onChangeText={setPoints} keyboardType="number-pad" />
        <Text style={styles.label}>Category</Text>
        <View style={styles.chips}>
          {data.categories.map((c) => (
            <Chip
              key={c.slug}
              label={c.name}
              selected={form.category === c.slug}
              onPress={() => setForm({ ...form, category: c.slug })}
            />
          ))}
        </View>
        <View style={styles.row}>
          <Text style={[styles.label, styles.flex]}>Active (visible to goobers)</Text>
          <Switch
            value={form.is_active}
            onValueChange={(is_active) => setForm({ ...form, is_active })}
            trackColor={{ true: colors.primary, false: colors.border }}
          />
        </View>
      </Card>

      <ErrorText message={actionError} />
      <Button title={isNew ? 'Create objective' : 'Save changes'} onPress={save} loading={saving} disabled={!valid} />

      {!isNew && isAdmin(profile?.role) ? (
        confirmDelete ? (
          <View style={styles.row}>
            <Button title="Cancel" variant="secondary" style={styles.flex} onPress={() => setConfirmDelete(false)} />
            <Button title="Delete" variant="danger" style={styles.flex} onPress={remove} />
          </View>
        ) : (
          <Button title="Delete objective" variant="ghost" onPress={() => setConfirmDelete(true)} />
        )
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  card: { gap: space.md },
  multiline: { minHeight: 90, paddingTop: space.md, textAlignVertical: 'top' },
  label: { fontSize: 13, fontWeight: '700', color: colors.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
