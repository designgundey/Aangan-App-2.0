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
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SiteHeader } from '@/components';
import { I18nProvider } from '@/i18n';
import { StoreProvider } from '@/state/store';
import { colors } from '@/theme';

void SplashScreen.preventAutoHideAsync();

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
