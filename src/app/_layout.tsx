import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Notices } from '@/components/notices';
import { startPro } from '@/lib/pro';
import { watchLeaving } from '@/lib/rate';
import { sweepShares } from '@/lib/share';
import { F, useC } from '@/theme';

// A screen that throws while drawing shows "couldn't show this screen" with Try again, never a blank app (43dc).
export { ErrorBoundary } from '@/components/error-boundary';

export default function RootLayout() {
  const c = useC();
  const insets = useSafeAreaInsets();
  // Launch: Pro from the App Store (the keychain copy works offline meanwhile), and any backup copy left by a crash.
  useEffect(() => {
    void startPro();
    sweepShares();
    return watchLeaving(); // a rating request never outlives the visit it was earned in
  }, []);
  const base = c.scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, background: c.bg, card: c.bg, text: c.text, border: c.line, primary: c.accent } };
  const pushed = { headerShown: true, headerStyle: { backgroundColor: c.bg }, headerTintColor: c.text, headerShadowVisible: false,
    headerTitleStyle: { fontFamily: F.serif, fontWeight: '600' as const }, headerBackButtonDisplayMode: 'minimal' as const };
  const sheet = { ...pushed, presentation: 'modal' as const };
  return (
    <ThemeProvider value={theme}>
      <StatusBar style={c.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="bed/[id]" options={{ ...pushed, title: '', fullScreenGestureEnabled: false }} />
        <Stack.Screen name="bed-edit" options={{ ...sheet, title: 'Bed' }} />
        <Stack.Screen name="pick" options={{ ...sheet, title: 'Choose a crop' }} />
        <Stack.Screen name="square" options={{ ...sheet, title: 'Square' }} />
        <Stack.Screen name="crop/[id]" options={{ ...pushed, title: '' }} />
        <Stack.Screen name="crop-edit" options={{ ...sheet, title: 'Your own crop' }} />
        <Stack.Screen name="frost" options={{ ...pushed, title: 'Frost dates' }} />
        <Stack.Screen name="privacy" options={{ ...pushed, title: 'Privacy' }} />
        <Stack.Screen name="pro" options={{ ...pushed, title: 'Sowplot Pro' }} />
        <Stack.Screen name="welcome" options={{ gestureEnabled: false }} />
      </Stack>
      {/* What just happened, or what's wrong, over every screen (one place, so VoiceOver hears it once). It sits
          above the tab bar: at the top it covered the page's title and its back button. */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: insets.bottom + 64, maxWidth: 616, alignSelf: 'center' }}><Notices /></View>
    </ThemeProvider>
  );
}
