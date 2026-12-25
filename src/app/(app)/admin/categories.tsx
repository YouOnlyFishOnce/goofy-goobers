import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Card, ErrorText, Field, Loading, SectionTitle } from '@/components/ui';
import { createCategory, deleteCategory, listCategories, updateCategory } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { isAdmin } from '@/lib/roles';
import type { Category } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { colors, space } from '@/theme';

type Draft = { name: string; emoji: string; sortOrder: string };

function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function describeError(e: unknown) {
  const message = e instanceof Error ? e.message : String(e);
  if (message.includes('categories_pkey')) return 'A category with that name already exists.';
  if (message.includes('foreign key')) return 'Objectives still use this category. Move them to another category first.';
  if (message.includes('slug_check')) return 'Names need at least two letters or numbers.';
  return message;
}

export default function Categories() {
  const { profile } = useMe();
  const { data, error, loading, setData } = useLoad(listCategories, []);
  const [draft, setDraft] = useState<Draft>({ name: '', emoji: '', sortOrder: '' });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  if (profile && !isAdmin(profile.role)) return <Redirect href="/home" />;
  if (loading) return <Loading />;
  if (!data) return <ErrorText message={error} />;

  const slug = slugify(draft.name);
  const nextSortOrder = Math.max(0, ...data.map((c) => c.sort_order)) + 1;

  const create = async () => {
    setCreating(true);
    setCreateError(null);
    try {
      const category = await createCategory({
        slug,
        name: draft.name.trim(),
        emoji: draft.emoji.trim() || '⭐',
        sort_order: draft.sortOrder ? Number.parseInt(draft.sortOrder, 10) : nextSortOrder,
      });
      setData([...data, category].sort((a, b) => a.sort_order - b.sort_order));
      setDraft({ name: '', emoji: '', sortOrder: '' });
    } catch (e) {
      setCreateError(describeError(e));
    } finally {
      setCreating(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <SectionTitle>New category</SectionTitle>
      <Card style={styles.card}>
        <Field label="Name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} maxLength={40} placeholder="Music" />
        <View style={styles.row}>
          <Field
            label="Emoji"
            value={draft.emoji}
            onChangeText={(emoji) => setDraft({ ...draft, emoji })}
            maxLength={8}
            placeholder="⭐"
            containerStyle={styles.flex}
          />
          <Field
            label="Sort order"
            value={draft.sortOrder}
            onChangeText={(sortOrder) => setDraft({ ...draft, sortOrder })}
            keyboardType="number-pad"
            placeholder={String(nextSortOrder)}
            containerStyle={styles.flex}
          />
        </View>
        {slug ? <Text style={styles.help}>ID: {slug}</Text> : null}
        <ErrorText message={createError} />
        <Button title="Create category" onPress={create} loading={creating} disabled={slug.length < 2 || !draft.name.trim()} />
      </Card>

      <SectionTitle>Categories ({data.length})</SectionTitle>
      {data.map((category) =>
        editing === category.slug ? (
          <CategoryEditor
            key={category.slug}
            category={category}
            onDone={(next) => {
              setEditing(null);
              if (next === 'deleted') setData(data.filter((c) => c.slug !== category.slug));
              else if (next) setData(data.map((c) => (c.slug === next.slug ? next : c)).sort((a, b) => a.sort_order - b.sort_order));
            }}
          />
        ) : (
          <Card key={category.slug} style={styles.item} onPress={() => setEditing(category.slug)}>
            <Text style={styles.emoji}>{category.emoji}</Text>
            <View style={styles.flex}>
              <Text style={styles.name}>{category.name}</Text>
              <Text style={styles.help}>
                {category.slug} · order {category.sort_order}
              </Text>
            </View>
            <Text style={styles.edit}>Edit</Text>
          </Card>
        ),
      )}
    </ScrollView>
  );
}

function CategoryEditor({ category, onDone }: { category: Category; onDone: (next: Category | 'deleted' | null) => void }) {
  const [draft, setDraft] = useState<Draft>({
    name: category.name,
    emoji: category.emoji,
    sortOrder: String(category.sort_order),
  });
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const run = async (action: () => Promise<Category | 'deleted'>) => {
    setSaving(true);
    setActionError(null);
    try {
      onDone(await action());
    } catch (e) {
      setActionError(describeError(e));
      setConfirmDelete(false);
      setSaving(false);
    }
  };

  const sortOrder = Number.parseInt(draft.sortOrder, 10);

  return (
    <Card style={styles.card}>
      <Field label="Name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} maxLength={40} />
      <View style={styles.row}>
        <Field label="Emoji" value={draft.emoji} onChangeText={(emoji) => setDraft({ ...draft, emoji })} maxLength={8} containerStyle={styles.flex} />
        <Field
          label="Sort order"
          value={draft.sortOrder}
          onChangeText={(value) => setDraft({ ...draft, sortOrder: value })}
          keyboardType="number-pad"
          containerStyle={styles.flex}
        />
      </View>
      <ErrorText message={actionError} />
      <View style={styles.row}>
        <Button title="Cancel" variant="ghost" style={styles.flex} disabled={saving} onPress={() => onDone(null)} />
        <Button
          title="Save"
          style={styles.flex}
          loading={saving}
          disabled={!draft.name.trim() || Number.isNaN(sortOrder)}
          onPress={() =>
            run(() =>
              updateCategory(category.slug, { name: draft.name.trim(), emoji: draft.emoji.trim() || '⭐', sort_order: sortOrder }),
            )
          }
        />
      </View>
      {confirmDelete ? (
        <View style={styles.row}>
          <Button title="Keep it" variant="secondary" style={styles.flex} onPress={() => setConfirmDelete(false)} />
          <Button
            title="Delete"
            variant="danger"
            style={styles.flex}
            disabled={saving}
            onPress={() => run(async () => (await deleteCategory(category.slug), 'deleted'))}
          />
        </View>
      ) : (
        <Button title="Delete category" variant="ghost" disabled={saving} onPress={() => setConfirmDelete(true)} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  card: { gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  emoji: { fontSize: 24 },
  name: { fontSize: 16, fontWeight: '600', color: colors.ink },
  edit: { fontSize: 13, fontWeight: '700', color: colors.accent },
  help: { color: colors.muted, fontSize: 13 },
});
