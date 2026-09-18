import { useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Logo, Screen, Txt, Wordmark } from '@/components';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors } from '@/theme';

/** 0A · SPLASH — holds while state hydrates, then routes by onboarding status. */
export default function Splash() {
  const router = useRouter();
  const { t, ready } = useI18n();
  const { state } = useStore();

  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(rise, {
        toValue: 0,
        duration: 620,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fade, rise]);

  useEffect(() => {
    if (!ready || !state.hydrated) return;
    const timer = setTimeout(() => {
      if (state.user.onboarded) {
        router.replace(state.mode === 'provider' ? '/(provider)/dashboard' : '/(tourist)/home');
      } else {
        // Straight to sign-in. The site has no language step — it ships in
        // English — so onboarding no longer opens with one. The screen itself
        // is kept, reachable from Profile, for anyone who wants to switch.
        router.replace('/(onboarding)/login');
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [ready, state.hydrated, state.user.onboarded, state.mode, router]);

  return (
    <Screen tone="ink" edges="none">
      <View style={styles.center}>
        <Animated.View style={{ opacity: fade, transform: [{ translateY: rise }] }}>
          <Logo size={96} style={styles.mark} />
          <View style={styles.wordmark}>
            <Wordmark height={34} color={colors.cream} />
          </View>
          <Txt size={11} color={colors.sage} center style={{ marginTop: 4, letterSpacing: 0.7 }}>
            By studio 1947
          </Txt>
          <Txt size={14} color={colors.sage} center style={{ marginTop: 6 }}>
            {t('tagline')}
          </Txt>
        </Animated.View>

        <View style={styles.dots}>
          <View style={[styles.dot, { backgroundColor: colors.lime }]} />
          <View style={styles.dot} />
          <View style={styles.dot} />
        </View>
      </View>

      <Txt mono size={10} color="#5D6B5F" letterSpacing={1.4} center style={styles.footer}>
        {t('madeInHills')} 🏔
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  mark: { alignSelf: 'center', transform: [{ rotate: '-4deg' }] },
  wordmark: { marginTop: 22, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 6, marginTop: 36 },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(244,241,231,0.3)',
  },
  footer: { paddingBottom: 40 },
});
