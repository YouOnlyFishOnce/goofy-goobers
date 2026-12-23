import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { StarMark } from '@/components/StarMark';
import { StatGrid } from '@/components/StatGrid';
import { Avatar, Button, Card, Chip, ErrorText, Field, Loading, Meta, Screen } from '@/components/ui';
import { getStats, updateProfile } from '@/lib/api';
import { useAuth, useMe } from '@/lib/auth';
import { useLoad } from '@/lib/useLoad';
import { colors, displayFont, fonts, space } from '@/theme';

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
          <View style={styles.heroTop}>
            <StarMark size={26} />
            <Avatar emoji={profile?.avatar_emoji ?? '🤪'} size={44} />
          </View>
          <View style={styles.metaRow}>
            <Meta label="Goober" value={`@${profile?.username ?? ''}`} />
            <Meta label="Role" value={profile?.role === 'admin' ? 'Admin' : 'Member'} />
          </View>
          <Text style={styles.name} numberOfLines={2} adjustsFontSizeToFit>
            {profile?.display_name ?? '…'}
          </Text>
        </View>

        {loading ? (
          <Loading />
        ) : stats ? (
          <>
            <View style={styles.points}>
              <Text style={styles.pointsLabel}>Total points</Text>
              <Text style={styles.pointsValue}>{stats.total_points}</Text>
            </View>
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
            <MenuRow title="Edit profile" onPress={startEditing} />
            <MenuRow title="Objective preferences" onPress={() => router.push('/preferences')} />
            <MenuRow title="Past objectives" onPress={() => router.push('/history')} />
            <MenuRow title="Friends" onPress={() => router.push('/friends')} />
            {profile?.role === 'admin' ? <MenuRow title="Manage objectives" onPress={() => router.push('/admin')} /> : null}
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
  name: { ...fonts.display, fontSize: 64, lineHeight: 70, textTransform: 'lowercase' },
  points: { backgroundColor: colors.primary, padding: space.lg, paddingTop: space.xl },
  pointsValue: { fontFamily: displayFont, fontSize: 72, lineHeight: 80, color: colors.onPrimary },
  pointsLabel: { color: colors.onPrimary, fontWeight: '700', fontSize: 12 },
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
  avatars: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', gap: space.md },
  menu: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.ink },
});

function MenuRow({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.6 }]}>
      <Text style={styles.menuText}>{title}</Text>
      <Ionicons name="arrow-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}
