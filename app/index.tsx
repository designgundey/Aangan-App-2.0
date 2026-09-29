import { useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ImageBackground, StyleSheet, useWindowDimensions, View } from 'react-native';

import { SplashWordmark } from '@/components/SplashWordmark';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';

/** The website's splash green (frontend/index.html, #app-splash). */
const SPLASH_GREEN = '#2C5E3B';
/** A beat on the finished wordmark before moving on, so the drawing reads as complete. */
const HOLD_MS = 250;

/**
 * 0A · SPLASH — the website's loading animation: the hand-drawn "aangan" wordmark writes itself
 * across the tea-garden photo on the brand green (frontend/index.html, #app-splash).
 *
 * The native launch screen (app.json, expo-splash-screen) is plain brand green with no logo, so
 * the hand-off from it to this screen is seamless: the photo and the drawing simply begin.
 *
 * It holds until the drawing has finished and the stored state has loaded, then routes by
 * onboarding status, the same destinations as before.
 */
export default function Splash() {
  const router = useRouter();
  const { ready } = useI18n();
  const { state } = useStore();
  const { width, height } = useWindowDimensions();
  const [drawn, setDrawn] = useState(false);
  const [photoReady, setPhotoReady] = useState(false);
  const [launchGone, setLaunchGone] = useState(false);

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
    // and it keeps the photo up until the next screen has drawn. Fading here first left a bare
    // green screen for the second or two the home feed takes to build.
    const timer = setTimeout(() => {
      if (state.user.onboarded) {
        router.replace(state.mode === 'provider' ? '/(provider)/dashboard' : '/(tourist)/home');
      } else {
        router.replace('/(onboarding)/login');
      }
    }, HOLD_MS);
    return () => clearTimeout(timer);
  }, [drawn, ready, state.hydrated, state.user.onboarded, state.mode, router]);

  // The site: `width: 55vw; max-width: 280px`, sitting 16vh from the top.
  const wordmarkWidth = Math.min(width * 0.55, 280);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={StyleSheet.absoluteFill}>
        <ImageBackground
          source={require('../assets/splash-bg.webp')}
          resizeMode="cover"
          style={[styles.bg, { paddingTop: height * 0.16 }]}
          onLoadEnd={() => setPhotoReady(true)}
        >
          <SplashWordmark
            width={wordmarkWidth}
            play={photoReady && launchGone}
            onDrawn={() => setDrawn(true)}
          />
        </ImageBackground>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SPLASH_GREEN },
  bg: { flex: 1, alignItems: 'center', backgroundColor: SPLASH_GREEN },
});
