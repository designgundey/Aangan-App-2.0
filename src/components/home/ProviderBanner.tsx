import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ArrowRight } from 'phosphor-react-native';
import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { useAg } from '@/ag';
import { useI18n } from '@/i18n';
import { useHostSignupInfo } from '@/provider/form/QuickFill';
import { radius } from '@/theme';

import { Txt } from '../Txt';

/** The site's banner photo (frontend/src/pages/Discover.tsx `RED_PANDA`). */
const RED_PANDA = 'https://images.unsplash.com/photo-1542880941-1abfea46bba6?w=400&q=80';

/** The pine-gradient provider call-to-action that closes the site's home page. */
export function ProviderBanner() {
  const { c } = useAg();
  const { t } = useI18n();
  // Hosts start free (server lib/hostGrace.ts), so the chip leads with that, as on the website.
  const { grace_bookings } = useHostSignupInfo();

  return (
    <LinearGradient
      colors={[c.r, c.rPress]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.banner}
    >
      <Image source={{ uri: RED_PANDA }} style={styles.panda} accessibilityLabel="" />

      <View style={styles.body}>
        <View style={styles.chip}>
          <Txt font="displayBlack" size={11} color={c.rPress}>
            {t('freeChip', { count: grace_bookings })}
          </Txt>
        </View>

        <Txt font="displayBlack" size={26} lineHeight={30} color={c.onR} style={{ marginTop: 12 }}>
          {t('providerOnboardTitle')}
        </Txt>
        <Txt size={14} lineHeight={20} color="rgba(255,255,255,0.9)" style={{ marginTop: 8 }}>
          {t('providerOnboardSub')}
        </Txt>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('heroCtaProvider')}
          onPress={() => router.push('/provider/join' as never)}
          style={({ pressed }) => [styles.cta, { backgroundColor: c.onR }, pressed && styles.pressed]}
        >
          <Txt font="displayBlack" size={14} color={c.r}>
            {t('heroCtaProvider')}
          </Txt>
          <ArrowRight size={16} color={c.r} weight="bold" />
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.panel, padding: 24, overflow: 'hidden' },
  body: { maxWidth: 420 },
  chip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  cta: {
    marginTop: 20,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: radius.pill,
  },
  panda: {
    position: 'absolute',
    right: -32,
    bottom: -32,
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.2)',
    opacity: 0.9,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
