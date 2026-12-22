import { Tabs } from 'expo-router/js-tabs';

import { BottomBar } from '@/components/BottomBar';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <BottomBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="go" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
