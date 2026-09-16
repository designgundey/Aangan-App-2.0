// Imported per weight rather than from the package root — importing the root
// pulls every weight's .ttf into the bundle (~4 MB of unused fonts).
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { DMSans_800ExtraBold } from '@expo-google-fonts/dm-sans/800ExtraBold';
import { NotoSansBengali_500Medium } from '@expo-google-fonts/noto-sans-bengali/500Medium';
import { NotoSansBengali_700Bold } from '@expo-google-fonts/noto-sans-bengali/700Bold';
import { NotoSansDevanagari_500Medium } from '@expo-google-fonts/noto-sans-devanagari/500Medium';
import { NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari/700Bold';
import { useFonts } from 'expo-font';
import { Stack, usePathname, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BottomNav, SiteHeader } from '@/components';
import { I18nProvider } from '@/i18n';
import { StoreProvider } from '@/state/store';
import { colors, useLayout } from '@/theme';

void SplashScreen.preventAutoHideAsync();

/**
 * Expo Router renders this instead of unmounting the app when a screen throws.
 *
 * There was no boundary at all, so a render error took the whole app down — to a red screen in
 * development and to nothing at all in a release build. With no crash reporting either (the
 * backend has Sentry; this does not), such a crash was simply invisible. A boundary is not a
 * substitute for reporting, but it does mean the person holding the phone gets a way out
 * instead of a dead screen.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={boundary.wrap}>
      <Text style={boundary.title}>Something went wrong</Text>
      <Text style={boundary.body}>
        {error?.message || 'The screen could not be shown.'}
      </Text>
      <Pressable accessibilityRole="button" onPress={() => void retry()} style={boundary.button}>
        <Text style={boundary.buttonLabel}>Try again</Text>
      </Pressable>
    </View>
  );
}

const boundary = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 32,
    backgroundColor: colors.bg,
  },
  title: { fontSize: 19, fontWeight: '700', color: colors.text, textAlign: 'center' },
  body: { fontSize: 13, lineHeight: 19, color: colors.textMuted, textAlign: 'center' },
  button: {
    marginTop: 10,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 26,
    borderRadius: 999,
    backgroundColor: colors.green,
  },
  buttonLabel: { color: colors.cream, fontSize: 14, fontWeight: '700' },
});

/**
 * The bottom nav, mounted once beside the navigator rather than per screen —
 * the mirror of `SiteHeader`, which serves the same destinations from the top
 * on wide viewports.
 *
 * The site renders its bar on every route, sign-in included (no tab highlights
 * there, which is deliberate). The one exception here is the splash at
 * `index`, which only decides where to send you and has no counterpart on the
 * site.
 */
function PhoneNav() {
  const { isWide } = useLayout();
  const pathname = usePathname();
  if (isWide || pathname === '/') return null;
  return <BottomNav />;
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    DMSans_800ExtraBold,
    Devanagari_500Medium: NotoSansDevanagari_500Medium,
    Devanagari_700Bold: NotoSansDevanagari_700Bold,
    Bengali_500Medium: NotoSansBengali_500Medium,
    Bengali_700Bold: NotoSansBengali_700Bold,
  });

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.bg);
  }, []);

  useEffect(() => {
    // Hide the splash once fonts resolve — even on failure, so a missing font
    // never leaves the user staring at the splash forever.
    if (loaded || error) void SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <I18nProvider>
          <StoreProvider>
            {/* The site header sits above the navigator so it persists across
                pushed routes on web, and renders nothing on phone widths. */}
            <View style={{ flex: 1, backgroundColor: colors.bg }}>
              <SiteHeader />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.bg },
                  animation: 'slide_from_right',
                }}
              >
                <Stack.Screen name="index" options={{ animation: 'fade' }} />
                <Stack.Screen name="(onboarding)" options={{ animation: 'fade' }} />
                <Stack.Screen name="(tourist)" options={{ animation: 'fade' }} />
                <Stack.Screen name="(provider)" options={{ animation: 'fade' }} />
              </Stack>
              <PhoneNav />
            </View>
          </StoreProvider>
        </I18nProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
