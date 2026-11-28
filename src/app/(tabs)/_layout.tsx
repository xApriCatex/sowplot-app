import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { View } from 'react-native';

import { useC } from '@/theme';

export default function TabsLayout() {
  const c = useC();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <NativeTabs tintColor={c.accent} labelStyle={{ color: c.muted }} backgroundColor={c.bg}>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>Garden</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'square.grid.3x3', selected: 'square.grid.3x3.fill' }} md={{ default: 'grid_view', selected: 'grid_view' }} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="todo">
          <NativeTabs.Trigger.Label>To do</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'checklist', selected: 'checklist' }} md={{ default: 'checklist', selected: 'checklist' }} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="crops">
          <NativeTabs.Trigger.Label>Crops</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'leaf', selected: 'leaf.fill' }} md={{ default: 'eco', selected: 'eco' }} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="settings">
          <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md={{ default: 'settings', selected: 'settings' }} />
        </NativeTabs.Trigger>
      </NativeTabs>
    </View>
  );
}
