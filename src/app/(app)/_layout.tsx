import { Redirect, Stack } from 'expo-router';

import { Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors } from '@/theme';

export default function SignedInLayout() {
  const { session, loading } = useAuth();
  if (loading) return <Loading />;
  if (!session) return <Redirect href="/" />;

  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerBackTitle: 'Back',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontWeight: '700', fontSize: 16 },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="friends" options={{ title: 'Friends' }} />
      <Stack.Screen name="history" options={{ title: 'Past objectives' }} />
      <Stack.Screen name="scan" options={{ title: 'Scan a goober' }} />
      <Stack.Screen name="preferences" options={{ title: 'Objective preferences' }} />
      <Stack.Screen name="objective/[id]" options={{ title: 'Objective' }} />
      <Stack.Screen name="attempt/[id]" options={{ title: 'Objective' }} />
      <Stack.Screen name="user/[id]" options={{ title: 'Goober' }} />
      <Stack.Screen name="admin/index" options={{ title: 'Manage objectives' }} />
      <Stack.Screen name="admin/[id]" options={{ title: 'Edit objective' }} />
      <Stack.Screen name="admin/categories" options={{ title: 'Categories' }} />
      <Stack.Screen name="admin/users" options={{ title: 'Users' }} />
    </Stack>
  );
}
