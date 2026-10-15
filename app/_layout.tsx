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
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BottomNav, CategorySheet, LoginProvider, SiteHeader, ToastProvider } from '@/components';
import { I18nProvider } from '@/i18n';
import { onReopenCategorySheet } from '@/state/categorySheet';
import { ScrollBusProvider, useScrollBus } from '@/state/scrollContext';
import { StoreProvider } from '@/state/store';
import { useStore } from '@/state/store';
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
/**
 * On the tourist home screen (guest hero), the bottom nav starts hidden and
 * slides up once the user has scrolled past the hero. On every other screen it
 * is always visible. The hamburger inside HomeHero carries the nav links before
 * the nav becomes visible.
 */
/**
 * Screens that end in their own full-width button (Continue, Book now, Save). The bar floats over
 * the screen, so on these it would sit on top of that button; they are single-purpose flows that
 * have a back arrow, so the bar steps aside.
 */
const OWN_FOOTER_ROUTES = [
  /^\/provider\/(join|setup|plan|kyc|listing-editor)/,
  /^\/book\//,
  /^\/stay\//,
];

function PhoneNav() {
  const { isWide } = useLayout();
  const pathname = usePathname();
  const { state } = useStore();
  const { subscribe } = useScrollBus();

  const isGuest = !state.user.onboarded;
  const isHome = pathname === '/(tourist)/home' || pathname === '/home';
  // Hide initially on the home hero screen until user scrolls
  const hideUntilScroll = isHome;

  const slideY = useRef(new Animated.Value(hideUntilScroll ? 120 : 0)).current;
  // This is deliberately separate from render state: scroll events arrive every frame and the
  // listener must not trigger a React render while the bar animates.
  const visibleRef = useRef(!hideUntilScroll);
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

  useEffect(() => {
    if (!hideUntilScroll) {
      // Non-home routes: always visible, reset
      visibleRef.current = true;
      Animated.spring(slideY, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
      return;
    }
    // Guest on home: subscribe to scroll events from home screen
    const unsub = subscribe((offset) => {
      // Hysteresis stops repeated animations when a gesture hovers at the hero boundary.
      if (offset > 88 && !visibleRef.current) {
        visibleRef.current = true;
        slideY.stopAnimation();
        Animated.spring(slideY, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 4,
          speed: 14,
        }).start();
      } else if (offset < 28 && visibleRef.current) {
        visibleRef.current = false;
        slideY.stopAnimation();
        Animated.timing(slideY, {
          toValue: 120,
          duration: 220,
          useNativeDriver: true,
        }).start();
      }
    });
    return unsub;
  }, [hideUntilScroll, subscribe, slideY]);

  // Reset when navigating away from home
  useEffect(() => {
    if (!isHome) {
      slideY.setValue(0);
      visibleRef.current = true;
    } else if (hideUntilScroll) {
      slideY.setValue(120);
      visibleRef.current = false;
    }
  }, [pathname, hideUntilScroll, isHome, slideY]);

  if (isWide || pathname === '/' || OWN_FOOTER_ROUTES.some((re) => re.test(pathname))) return null;

  // The sheet is a sibling of the animated wrapper, not a child: its absolute
  // fill has to resolve against the whole screen, and it is painted first so
  // the bar stays on top and the Categories tab can close it. It renders even
  // while the bar is tucked away on the home hero, so going back from a
  // category can land on it there too.
  return (
    <>
      <CategorySheet visible={typeOpen} onClose={() => setTypeOpen(false)} />
      {/* This stays mounted and is absolutely positioned. Mounting it when scrolling previously
          resized the Stack and created the perceptible jump just as the blurred bar appeared. */}
      <Animated.View
        style={[
          styles.phoneNav,
          { transform: [{ translateY: typeOpen ? 0 : slideY }] },
        ]}
      >
        <BottomNav typeOpen={typeOpen} setTypeOpen={setTypeOpen} />
      </Animated.View>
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
      console.log('[RootLayout] Hiding splash screen');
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
                <PhoneNav />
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
