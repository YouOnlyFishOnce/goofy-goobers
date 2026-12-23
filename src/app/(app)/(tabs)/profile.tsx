import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { StatGrid } from '@/components/StatGrid';
import { Avatar, Button, Card, Chip, ErrorText, Field, Loading, Screen } from '@/components/ui';
import { getStats, updateProfile } from '@/lib/api';
import { useAuth, useMe } from '@/lib/auth';
import { useLoad } from '@/lib/useLoad';
import { colors, space } from '@/theme';

const AVATARS = ['🤪', '😎', '🦄', '🐸', '🦖', '🐙', '👽', '🤠', '🧙', '🐼', '🍕', '🌈'];

export default function Profile() {
  const { userId, profile } = useMe();
  const { refreshProfile, signOut } = useAuth();
  const { data: stats, error, loading, refreshing, reload } = useLoad(() => getStats(userId), [userId]);
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [avatar, setAvatar] = useState('🤪');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const startEditing = () => {
    setDisplayName(profile?.display_name ?? '');
    setUsername(profile?.username ?? '');
    setAvatar(profile?.avatar_emoji ?? '🤪');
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
        avatar_emoji: avatar,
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
          <Avatar emoji={profile?.avatar_emoji ?? '🤪'} size={88} />
          <Text style={styles.name}>{profile?.display_name ?? '…'}</Text>
          <Text style={styles.username}>@{profile?.username}</Text>
          {profile?.role === 'admin' ? <Text style={styles.admin}>Admin</Text> : null}
        </View>

        {loading ? (
          <Loading />
        ) : stats ? (
          <>
            <Card style={styles.points}>
              <Text style={styles.pointsValue}>{stats.total_points}</Text>
              <Text style={styles.pointsLabel}>total points</Text>
            </Card>
            <StatGrid stats={stats} />
          </>
        ) : null}
        <ErrorText message={error} />

        {editing ? (
          <Card style={styles.edit}>
            <Field label="Display name" value={displayName} onChangeText={setDisplayName} maxLength={40} />
            <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" maxLength={24} />
            <Text style={styles.fieldLabel}>Avatar</Text>
            <View style={styles.avatars}>
              {AVATARS.map((a) => (
                <Chip key={a} label={a} selected={avatar === a} onPress={() => setAvatar(a)} />
              ))}
            </View>
            <ErrorText message={saveError} />
            <View style={styles.row}>
              <Button title="Cancel" variant="ghost" onPress={() => setEditing(false)} style={styles.flex} />
              <Button title="Save" onPress={save} loading={saving} disabled={!displayName.trim()} style={styles.flex} />
            </View>
          </Card>
        ) : (
          <View style={styles.menu}>
            <Button title="Edit profile" variant="secondary" onPress={startEditing} icon={<Ionicons name="pencil" size={18} color={colors.accent} />} />
            <Button title="Objective preferences" variant="secondary" onPress={() => router.push('/preferences')} icon={<Ionicons name="options" size={18} color={colors.accent} />} />
            <Button title="Past objectives" variant="secondary" onPress={() => router.push('/history')} icon={<Ionicons name="time" size={18} color={colors.accent} />} />
            <Button title="Friends" variant="secondary" onPress={() => router.push('/friends')} icon={<Ionicons name="people" size={18} color={colors.accent} />} />
            {profile?.role === 'admin' ? (
              <Button title="Manage objectives" variant="secondary" onPress={() => router.push('/admin')} icon={<Ionicons name="construct" size={18} color={colors.accent} />} />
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
  hero: { alignItems: 'center', gap: space.xs, paddingTop: space.lg },
  name: { fontSize: 26, fontWeight: '900', color: colors.ink, marginTop: space.sm },
  username: { color: colors.muted, fontWeight: '600' },
  admin: { color: colors.accent, fontWeight: '800' },
  points: { alignItems: 'center', backgroundColor: colors.primary, borderColor: colors.primary },
  pointsValue: { fontSize: 48, fontWeight: '900', color: '#fff' },
  pointsLabel: { color: '#fff', fontWeight: '700', opacity: 0.9 },
  edit: { gap: space.md },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: colors.muted },
  avatars: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', gap: space.md },
  menu: { gap: space.sm },
});
