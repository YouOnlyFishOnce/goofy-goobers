import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { StarMark } from '@/components/StarMark';
import { StatGrid } from '@/components/StatGrid';
import { Avatar, Button, Card, ErrorText, Field, Loading, Meta, PointsBlock, Screen } from '@/components/ui';
import { getStats, updateProfile } from '@/lib/api';
import { chooseProfilePhoto, removeProfilePhoto } from '@/lib/photos';
import { useAuth, useMe } from '@/lib/auth';
import { canManageObjectives, isAdmin, roleLabel } from '@/lib/roles';
import { useLoad } from '@/lib/useLoad';
import { colors, fonts, space, displayType } from '@/theme';

export default function Profile() {
  const { userId, profile } = useMe();
  const { refreshProfile, signOut } = useAuth();
  const { data: stats, error, loading, refreshing, reload } = useLoad(() => getStats(userId), [userId]);
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const startEditing = () => {
    setDisplayName(profile?.display_name ?? '');
    setUsername(profile?.username ?? '');
    setSaveError(null);
    setEditing(true);
  };

  const save = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await updateProfile(userId, {
        display_name: displayName.trim(),
        username: username.trim().toLowerCase(),
      });
      await refreshProfile();
      setEditing(false);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setSaveError(
        message.includes('profiles_username_key')
          ? 'That username is taken.'
          : message.includes('username_check')
            ? 'Usernames are 3–24 lowercase letters, numbers or underscores.'
            : message,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.primary} />}
      >
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <StarMark size={26} />
            <Avatar path={profile?.avatar_path} size={44} />
          </View>
          <View style={styles.metaRow}>
            <Meta label="Goober" value={`@${profile?.username ?? ''}`} />
            <Meta label="Role" value={roleLabel(profile?.role)} />
          </View>
          <Text style={styles.name} numberOfLines={2} adjustsFontSizeToFit>
            {profile?.display_name ?? '…'}
          </Text>
        </View>

        {loading ? (
          <Loading />
        ) : stats ? (
          <>
            <PointsBlock value={stats.total_points} note={`${stats.completed_count} objectives completed`} />
            <StatGrid stats={stats} />
          </>
        ) : null}
        <ErrorText message={error} />

        {editing ? (
          <Card style={styles.edit}>
            <Field label="Display name" value={displayName} onChangeText={setDisplayName} maxLength={40} />
            <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" maxLength={24} />
            <ProfilePhoto />
            <ErrorText message={saveError} />
            <View style={styles.row}>
              <Button title="Cancel" variant="ghost" onPress={() => setEditing(false)} style={styles.flex} />
              <Button title="Save" onPress={save} loading={saving} disabled={!displayName.trim()} style={styles.flex} />
            </View>
          </Card>
        ) : (
          <View style={styles.menu}>
            <MenuRow title="Edit profile" onPress={startEditing} />
            <MenuRow title="Objective preferences" onPress={() => router.push('/preferences')} />
            <MenuRow title="Past objectives" onPress={() => router.push('/history')} />
            <MenuRow title="Friends" onPress={() => router.push('/friends')} />
            {canManageObjectives(profile?.role) ? (
              <MenuRow title="Manage objectives" onPress={() => router.push('/admin')} />
            ) : null}
            {isAdmin(profile?.role) ? (
              <>
                <MenuRow title="Manage categories" onPress={() => router.push('/admin/categories')} />
                <MenuRow title="Manage users" onPress={() => router.push('/admin/users')} />
              </>
            ) : null}
            <Button title="Sign out" variant="ghost" onPress={signOut} />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  hero: { gap: space.lg, paddingTop: space.sm },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metaRow: { flexDirection: 'row', gap: space.xxl },
  name: { ...fonts.display, ...displayType(64), textTransform: 'lowercase' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  menuText: { fontSize: 15, color: colors.ink },
  edit: { gap: space.md },
  fieldLabel: fonts.label,
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  photoButtons: { flex: 1, gap: space.xs },
  row: { flexDirection: 'row', gap: space.md },
  menu: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.ink },
});

/** Saved as soon as it's picked, separately from the name fields. */
function ProfilePhoto() {
  const { profile } = useMe();
  const { refreshProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await refreshProfile();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!profile) return null;
  return (
    <View style={styles.edit}>
      <Text style={styles.fieldLabel}>Profile photo</Text>
      <View style={styles.photoRow}>
        <Avatar path={profile.avatar_path} size={72} />
        <View style={styles.photoButtons}>
          <Button
            title={profile.avatar_path ? 'Change photo' : 'Choose photo'}
            variant="secondary"
            loading={busy}
            icon={<Ionicons name="image-outline" size={18} color={colors.accent} />}
            onPress={() => run(() => chooseProfilePhoto(profile))}
          />
          {profile.avatar_path ? (
            <Button title="Remove photo" variant="ghost" disabled={busy} onPress={() => run(() => removeProfilePhoto(profile))} />
          ) : null}
        </View>
      </View>
      <ErrorText message={error} />
    </View>
  );
}

function MenuRow({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.6 }]}>
      <Text style={styles.menuText}>{title}</Text>
      <Ionicons name="arrow-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}
