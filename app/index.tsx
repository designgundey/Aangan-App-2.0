import { useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { coloursFor, DEFAULT_THEME } from '@/ag';
import { SplashWordmark } from '@/components/SplashWordmark';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';

/** The website's splash (frontend/index.html, #app-splash): typography only, no photo. */
// Kept literal: it must match the native launch screen (app.json expo-splash-screen backgroundColor),
// which is drawn before any theme or mode is read, so the hand-off stays seamless in both modes.
const SPLASH_BG = '#F7F8F4';
/** The default (Mitti) light accent: the saved theme is not read yet when the drawing starts. */
const SPLASH_INK = coloursFor(DEFAULT_THEME, 'light').r;
/** A beat on the finished wordmark before moving on, so the drawing reads as complete. */
const HOLD_MS = 250;
/**
 * The full 1.8 s drawing plays on the first launch after install. Later launches draw it in
 * QUICK_DRAW_MS: the fixed wait was about two seconds of every cold start, on top of loading.
 */
const SPLASH_SEEN_KEY = 'aangan.splashSeen';
const QUICK_DRAW_MS = 500;
const QUICK_HOLD_MS = 120;

/**
 * 0A · SPLASH — the website's loading animation: the hand-drawn "aangan" wordmark writes itself,
 * in the button green on a plain light background, with no photo (frontend/index.html,
 * #app-splash). Typography only, as the review asked.
 *
 * The native launch screen (app.json, expo-splash-screen) is the same plain colour with no logo,
 * so the hand-off from it to this screen is seamless: the drawing simply begins.
 *
 * It holds until the drawing has finished and the stored state has loaded, then routes by
 * onboarding status, the same destinations as before.
 */
export default function Splash() {
  const router = useRouter();
  const { ready } = useI18n();
  const { state } = useStore();
  const { width } = useWindowDimensions();
  const [drawn, setDrawn] = useState(false);
  const [launchGone, setLaunchGone] = useState(false);
  // null until read: whether the full drawing has been shown on this install before.
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(SPLASH_SEEN_KEY)
      .then((v) => setSeen(v === '1'))
      .catch(() => setSeen(false));
  }, []);

  // The root layout hides the native launch screen once fonts load; asking again here is how this
  // screen learns when it has actually gone, so the drawing starts where the user can see it. A
  // second call rejects harmlessly if it had already been hidden.
  useEffect(() => {
    SplashScreen.hideAsync()
      .catch(() => {})
      .finally(() => setLaunchGone(true));
  }, []);

  useEffect(() => {
    if (!drawn || !ready || !state.hydrated) return;
    // Straight on, with no fade of our own: the stack cross-fades this route (app/_layout.tsx),
    // and it keeps the wordmark up until the next screen has drawn.
    if (!seen) void AsyncStorage.setItem(SPLASH_SEEN_KEY, '1').catch(() => {});
    const timer = setTimeout(() => {
      // Home on both sides; a host's dashboard opens from Account (the website, 2026-11-27).
      router.replace('/(tourist)/home');
    }, seen ? QUICK_HOLD_MS : HOLD_MS);
    return () => clearTimeout(timer);
  }, [drawn, ready, state.hydrated, state.mode, router, seen]);

  // The site: `width: 55vw; max-width: 280px`, centred.
  const wordmarkWidth = Math.min(width * 0.55, 280);

  return (
    <View style={styles.root} testID="splash">
      <StatusBar style="dark" />
      <SplashWordmark
        width={wordmarkWidth}
        color={SPLASH_INK}
        play={launchGone && seen !== null}
        duration={seen ? QUICK_DRAW_MS : undefined}
        onDrawn={() => setDrawn(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: SPLASH_BG },
});
