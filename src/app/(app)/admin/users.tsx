import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { Avatar, Badge, Card, Chip, Empty, ErrorText, Field, Loading } from '@/components/ui';
import { listUsers, setUserRole } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { ROLES, isAdmin, roleLabel } from '@/lib/roles';
import type { AppRole, ManagedUser } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { colors, space } from '@/theme';

export default function Users() {
  const { userId, profile } = useMe();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const { data, error, loading, refreshing, reload, setData } = useLoad(() => listUsers(search), [search]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  if (profile && !isAdmin(profile.role)) return <Redirect href="/home" />;

  const changeRole = async (user: ManagedUser, role: AppRole) => {
    if (role === user.role || !data) return;
    setSavingId(user.id);
    setRoleError(null);
    try {
      const updated = await setUserRole(user.id, role);
      setData(data.map((u) => (u.id === user.id ? { ...u, role: updated.role } : u)));
    } catch (e) {
      setRoleError(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(u) => u.id}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      onRefresh={reload}
      refreshing={refreshing}
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <Field
            label="Search"
            value={query}
            onChangeText={setQuery}
            placeholder="Name, username or email"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.help}>
            Taskmasters create and edit objectives. Admins can also delete objectives, manage categories, tune scoring
            and change roles.
          </Text>
          <ErrorText message={error ?? roleError} />
        </View>
      }
      ListEmptyComponent={loading ? <Loading /> : <Empty title="No goobers found" body="Try a different search." />}
      renderItem={({ item }) => {
        const isMe = item.id === userId;
        const open = expanded === item.id;
        return (
          <Card style={styles.card} onPress={() => setExpanded(open ? null : item.id)}>
            <View style={styles.row}>
              <Avatar path={item.avatar_path} size={40} />
              <View style={styles.flex}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.display_name}
                  {isMe ? ' (you)' : ''}
                </Text>
                <Text style={styles.help} numberOfLines={1}>
                  @{item.username}
                  {item.email ? ` · ${item.email}` : ''}
                </Text>
              </View>
              {item.role !== 'user' ? <Badge label={roleLabel(item.role)} tone={item.role === 'admin' ? 'accent' : 'success'} /> : null}
            </View>
            {open ? (
              isMe ? (
                <Text style={styles.help}>You can’t change your own role. Ask another admin.</Text>
              ) : (
                <View style={styles.roles}>
                  {ROLES.map(({ role, label, description }) => (
                    <View key={role} style={styles.roleRow}>
                      <Chip
                        label={label}
                        selected={item.role === role}
                        onPress={savingId ? undefined : () => changeRole(item, role)}
                      />
                      <Text style={[styles.help, styles.flex]}>{description}</Text>
                    </View>
                  ))}
                </View>
              )
            ) : null}
          </Card>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: space.lg, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  header: { gap: space.md, marginBottom: space.md },
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { fontSize: 16, fontWeight: '600', color: colors.ink },
  roles: { gap: space.sm },
  roleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  help: { color: colors.muted, fontSize: 13 },
});
