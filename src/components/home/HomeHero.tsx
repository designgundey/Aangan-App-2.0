import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { gutter } from '@/theme';

import { Txt } from '../Txt';

/** The site's hero photo (frontend/src/pages/Discover.tsx `HERO_POSTER`). */
const HERO = 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&q=80';

/**
 * The full-height hero from the site's home page: photo, dark wash, the
 * headline in two lines, the subtitle, and the search panel beneath.
 *
 * On the site the panel is `BookingWidget`, an inline form. There is no room
 * for that at phone width, so the panel is a summary pill that opens the app's
 * existing search sheet — the same destination, one tap further in.
 */
export function HomeHero({ height, children }: { height: number; children?: React.ReactNode }) {
  const { t } = useI18n();

  return (
    <ImageBackground source={{ uri: HERO }} style={[styles.hero, { height }]} resizeMode="cover">
      {/* Keeps the headline legible over whatever the photo does. */}
      <LinearGradient
        colors={['rgba(20,32,26,0.35)', 'rgba(20,32,26,0.55)', 'rgba(20,32,26,0.85)']}
        style={StyleSheet.absoluteFill as never}
      />

      <View style={styles.body}>
        <Txt font="displayBlack" size={38} lineHeight={41} color="#FFFFFF" style={styles.title}>
          {t('heroTitle1')}
          {'\n'}
          {t('heroTitle2')}
        </Txt>
        <Txt size={15} lineHeight={22} color="rgba(255,255,255,0.9)" style={styles.sub}>
          {t('heroSubtitle')}
        </Txt>

        <View style={styles.panel}>{children}</View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  hero: { justifyContent: 'flex-end' },
  body: { paddingHorizontal: gutter, paddingBottom: 34 },
  title: { letterSpacing: -0.8 },
  sub: { marginTop: 14, maxWidth: 420 },
  panel: { marginTop: 26 },
});
