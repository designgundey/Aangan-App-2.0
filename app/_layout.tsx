// Imported per weight rather than from the package root — importing the root
// pulls every weight's .ttf into the bundle (~4 MB of unused fonts).
import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque/600SemiBold';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular';
import { InstrumentSans_500Medium } from '@expo-google-fonts/instrument-sans/500Medium';
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold';
import { InstrumentSans_700Bold } from '@expo-google-fonts/instrument-sans/700Bold';
import { NotoSansBengali_500Medium } from '@expo-google-fonts/noto-sans-bengali/500Medium';
import { NotoSansBengali_700Bold } from '@expo-google-fonts/noto-sans-bengali/700Bold';
import { NotoSansDevanagari_500Medium } from '@expo-google-fonts/noto-sans-devanagari/500Medium';
import { NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari/700Bold';
import { useFonts } from 'expo-font';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SiteHeader } from '@/components';
import { I18nProvider } from '@/i18n';
import { StoreProvider } from '@/state/store';
import { colors } from '@/theme';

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

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Bricolage_600SemiBold: BricolageGrotesque_600SemiBold,
    Bricolage_700Bold: BricolageGrotesque_700Bold,
    Bricolage_800ExtraBold: BricolageGrotesque_800ExtraBold,
    Instrument_400Regular: InstrumentSans_400Regular,
    Instrument_500Medium: InstrumentSans_500Medium,
    Instrument_600SemiBold: InstrumentSans_600SemiBold,
    Instrument_700Bold: InstrumentSans_700Bold,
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
            </View>
          </StoreProvider>
        </I18nProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
