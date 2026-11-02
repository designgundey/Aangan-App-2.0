// Imported per weight rather than from the package root — importing the root
// pulls every weight's .ttf into the bundle (~4 MB of unused fonts).
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { DMSans_800ExtraBold } from '@expo-google-fonts/dm-sans/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack, usePathname, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BottomNav, BusinessModeNotice, CategorySheet, LoginProvider, SiteHeader, ToastProvider, UpdateGate } from '@/components';
import { I18nProvider } from '@/i18n';
import { initCrashReporting, reportError } from '@/lib/crashReporting';
import { onReopenCategorySheet } from '@/state/categorySheet';
import { ScrollBusProvider } from '@/state/scrollContext';
import { StoreProvider } from '@/state/store';
import { button as buttonSize, colors, useLayout } from '@/theme';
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
    minHeight: buttonSize.main.height,
    justifyContent: 'center',
    paddingHorizontal: 26,
    borderRadius: 999,
    backgroundColor: colors.button,
  },
  buttonLabel: { color: colors.cream, fontSize: buttonSize.main.font, fontWeight: '700' },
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
  const [typeOpen, setTypeOpen] = useState(false);

  // An open category sheet belongs to the route it was opened from; leaving closes it. The one
  // exception is coming back from a category the sheet opened: that returns to the sheet.
  const reopenSheet = useRef(false);
  useEffect(
    () =>
      onReopenCategorySheet(() => {
        reopenSheet.current = true;
      }),
    [],
  );
  useEffect(() => {
    setTypeOpen(reopenSheet.current);
    reopenSheet.current = false;
  }, [pathname]);

  if (isWide || pathname === '/' || OWN_FOOTER_ROUTES.some((re) => re.test(pathname))) return null;

  // The sheet is a sibling of the nav bar, not a child: its absolute
  // fill has to resolve against the whole screen, and it is painted first so
  // the bar stays on top and the Categories tab can close it. It renders even
  // while the bar is tucked away on the home hero, so going back from a
  // category can land on it there too.
  return (
    <>
      <CategorySheet visible={typeOpen} onClose={() => setTypeOpen(false)} />
      <View style={styles.phoneNav}>
        <BottomNav typeOpen={typeOpen} setTypeOpen={setTypeOpen} />
      </View>
    </>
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

export default function RootLayout() {
  const [loaded, error] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    DMSans_800ExtraBold,
  });

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.bg);
  }, []);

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
          <StoreProvider>
            <ScrollBusProvider>
              <ToastProvider>
              <LoginProvider>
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
                <BusinessGate />
                <PhoneNav />
                <UpdateGate />
              </View>
              </LoginProvider>
              </ToastProvider>
            </ScrollBusProvider>
          </StoreProvider>
        </I18nProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
