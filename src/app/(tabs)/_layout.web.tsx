// Browser preview only: simple bottom tabs standing in for the iPhone's native tab bar.
import { Tabs } from 'expo-router';
import { View } from 'react-native';

import { useC } from '@/theme';

export default function TabsLayout() {
  const c = useC();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Tabs screenOptions={{ headerShown: false, tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.line },
        tabBarActiveTintColor: c.accent, tabBarInactiveTintColor: c.muted, tabBarIconStyle: { display: 'none' }, tabBarLabelStyle: { fontSize: 15, marginBottom: 14 } }}>
        <Tabs.Screen name="index" options={{ title: 'Garden' }} />
        <Tabs.Screen name="todo" options={{ title: 'To do' }} />
        <Tabs.Screen name="crops" options={{ title: 'Crops' }} />
        <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
      </Tabs>
    </View>
  );
}
