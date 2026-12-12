// Imported per weight rather than from the package root — importing the root
// pulls every weight's .ttf into the bundle (~4 MB of unused fonts).
import { NotoSans_400Regular } from '@expo-google-fonts/noto-sans/400Regular';
import { NotoSans_500Medium } from '@expo-google-fonts/noto-sans/500Medium';
import { NotoSans_600SemiBold } from '@expo-google-fonts/noto-sans/600SemiBold';
import { useFonts } from 'expo-font';
import { Stack, usePathname, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BusinessModeNotice, LoginProvider, SiteHeader, ToastProvider, UpdateGate } from '@/components';
import { SearchPopupHost } from '@/components/SearchPopup';
import { AgHeader, AgTabBar, SwitchPromptHost, ThemeProvider, useAg, useAgStyles, type Ag } from '@/ag';
import { I18nProvider } from '@/i18n';
import { LanguageSync } from '@/i18n/LanguageSync';
import { initCrashReporting, reportError } from '@/lib/crashReporting';
import { ScrollBusProvider } from '@/state/scrollContext';
import { StoreProvider } from '@/state/store';
import { NotificationTapRouter } from '@/notifications/TapRouter';
import { button as buttonSize, useLayout } from '@/theme';
import { isTravellerOnlyPath, useAudience } from '@/lib/audience';

initCrashReporting();
void SplashScreen.preventAutoHideAsync();

/**
 * Expo Router renders this instead of unmounting the app when a screen throws.
 *
 * There was no boundary at all, so a render error took the whole app down — to a red screen in
 * development and to nothing at all in a release build. With no crash reporting either (the
 * backend has Sentry; the app now reports through it too), such a crash was simply invisible. A boundary is not a
 * substitute for reporting, but it does mean the person holding the phone gets a way out
 * instead of a dead screen.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  // Outside the ThemeProvider this reads the default (Mitti light) theme, which is what it showed before.
  const boundary = useAgStyles(makeBoundary);
  useEffect(() => {
    reportError(error);
  }, [error]);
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

const makeBoundary = ({ c }: Ag) => StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 32,
    backgroundColor: c.page,
  },
  title: { fontSize: 19, fontWeight: '700', color: c.inkStrong, textAlign: 'center' },
  body: { fontSize: 13, lineHeight: 19, color: c.inkMuted, textAlign: 'center' },
  button: {
    marginTop: 10,
    minHeight: buttonSize.main.height,
    justifyContent: 'center',
    paddingHorizontal: 26,
    borderRadius: 999,
    backgroundColor: c.r,
  },
  buttonLabel: { color: c.onR, fontSize: buttonSize.main.font, fontWeight: '700' },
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
/**
 * The primary navigation remains visible on phone screens. Hiding it behind a scroll gesture on
 * Home made the app look as if navigation had stopped working after a fresh launch.
 */
/**
 * Screens that end in their own full-width button (Continue, Book now, Save). The bar floats over
 * the screen, so on these it would sit on top of that button; they are single-purpose flows that
 * have a back arrow, so the bar steps aside.
 */
const OWN_FOOTER_ROUTES = [
  /^\/provider\/(join|setup|plan|kyc|listing-editor)/,
  /^\/book\//,
  // The design-system gallery (app/dev/design.tsx), not a page of the app.
  /^\/dev\//,
];
// Listing detail pages (/stay, /listing) keep the bar, as the website does: their price card
// floats above it (components/listingDetail DetailPage).

/**
 * Covers a travelling screen (browse, book, saved, trips, plan, pass) while a host is on the
 * business side, leaving the tab bar above it, as the website's TravellerOnly does.
 */
function BusinessGate() {
  const pathname = usePathname();
  const { side } = useAudience();
  if (side !== 'business' || !isTravellerOnlyPath(pathname)) return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      <BusinessModeNotice />
    </View>
  );
}

function PhoneNav() {
  const { isWide } = useLayout();
  const pathname = usePathname();
  if (isWide || pathname === '/' || OWN_FOOTER_ROUTES.some((re) => re.test(pathname))) return null;

  return (
    <View style={styles.phoneNav}>
      <AgTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  phoneNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    elevation: 20,
  },
});

/** The app's page colour behind everything, following the theme and dark mode. */
function PageFrame({ children }: { children: React.ReactNode }) {
  const { c } = useAg();
  return <View style={{ flex: 1, backgroundColor: c.page }}>{children}</View>;
}

/** The window's own background (seen behind keyboard and screen transitions), kept on the page colour. */
function SystemBackground() {
  const { c } = useAg();
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(c.page);
  }, [c.page]);
  return null;
}

/**
 * How each screen comes in (native stack animations; the web shows them as a plain change):
 * a place rises into view, a task (booking, writing) comes up from the bottom like a sheet, a done
 * screen fades, a list pushes with iOS's parallax, and reading pages simply fade.
 */
const SCREEN_MOTION: Record<string, 'fade' | 'fade_from_bottom' | 'slide_from_bottom' | 'ios_from_right' | 'simple_push'> = {
  'stay/[id]': 'fade_from_bottom',
  'listing/[id]': 'fade_from_bottom',
  'business/[id]': 'fade_from_bottom',
  'plan/[id]': 'fade_from_bottom',
  'book/[stayId]': 'slide_from_bottom',
  'feed-compose': 'slide_from_bottom',
  'edit-profile': 'slide_from_bottom',
  'confirmed/[id]': 'fade',
  'request-sent/[id]': 'fade',
  'category/[type]': 'ios_from_right',
  explore: 'ios_from_right',
  saved: 'ios_from_right',
  trips: 'ios_from_right',
  notifications: 'ios_from_right',
  feed: 'ios_from_right',
  account: 'simple_push',
  profile: 'simple_push',
  about: 'fade',
  faq: 'fade',
  legal: 'fade',
  'policy/[doc]': 'fade',
  contact: 'fade',
  support: 'fade',
  responsible: 'fade',
  donate: 'fade',
  language: 'fade',
  theme: 'fade',
};

function RootStack() {
  const { c } = useAg();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: c.page },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="index" options={{ animation: 'fade' }} />
      <Stack.Screen name="(onboarding)" options={{ animation: 'fade' }} />
      <Stack.Screen name="(tourist)" options={{ animation: 'fade' }} />
      <Stack.Screen name="(provider)" options={{ animation: 'fade' }} />
      {/* Each kind of screen moves its own way, so going around the app does not feel like one slide. */}
      {Object.entries(SCREEN_MOTION).map(([name, animation]) => <Stack.Screen key={name} name={name} options={{ animation }} />)}
    </Stack>
  );
}

export default function RootLayout() {
  // Only what every launch draws with: the redesign's Noto Sans (src/ag/type.ts). DM Sans (5 faces)
  // was still loaded though nothing names it since the redesign; the Devanagari and Bengali faces
  // load with their language (src/i18n/scriptFonts.ts), before any text in it is drawn.
  const [loaded, error] = useFonts({
    NotoSans_400Regular,
    NotoSans_500Medium,
    NotoSans_600SemiBold,
  });

  useEffect(() => {
    if (loaded || error) {
      void SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <I18nProvider>
          <ThemeProvider>
          <StoreProvider>
            <ScrollBusProvider>
              <ToastProvider>
              <LoginProvider>
              {/* The site header sits above the navigator so it persists across
                  pushed routes on web, and renders nothing on phone widths. */}
              <PageFrame>
                <SystemBackground />
                <SiteHeader />
                <AgHeader />
                <View style={{ flex: 1 }}>
                <RootStack />
                <BusinessGate />
                </View>
                <SwitchPromptHost />
                <SearchPopupHost />
                <PhoneNav />
                <UpdateGate />
                <NotificationTapRouter />
                <LanguageSync />
              </PageFrame>
              </LoginProvider>
              </ToastProvider>
            </ScrollBusProvider>
          </StoreProvider>
          </ThemeProvider>
        </I18nProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
