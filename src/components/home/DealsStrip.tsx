import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ArrowRight, TrendUp } from 'phosphor-react-native';
import React from 'react';
import { ImageBackground, Pressable, StyleSheet, View } from 'react-native';

import { useI18n, type StringKey } from '@/i18n';
import { colors, radius } from '@/theme';

import { Txt } from '../Txt';

/**
 * The site's trending strip (frontend/src/pages/Discover.tsx `DEALS`).
 *
 * Each deal sits on a real photo of what it sells rather than a flat colour
 * block, with the gradient underneath as the fallback while the image loads.
 * Three across on the site's wider breakpoints; one per row at phone width,
 * which is what `grid-cols-1` gives there.
 */
const DEALS: {
  key: string;
  to: string;
  image: string;
  tag: StringKey;
  title: StringKey;
  sub: StringKey;
}[] = [
  {
    key: 'monsoon',
    to: '/category/homestay',
    image: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800&q=80',
    tag: 'dealMonsoonTag',
    title: 'dealMonsoonTitle',
    sub: 'dealMonsoonSub',
  },
  {
    key: 'sunrise',
    to: '/category/driver',
    image: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=800&q=80',
    tag: 'dealSunriseTag',
    title: 'dealSunriseTitle',
    sub: 'dealSunriseSub',
  },
  {
    key: 'tea',
    to: '/category/spot',
    image: 'https://images.pexels.com/photos/103875/pexels-photo-103875.jpeg?w=800',
    tag: 'dealTeaTag',
    title: 'dealTeaTitle',
    sub: 'dealTeaSub',
  },
];

export function DealsStrip() {
  const { t } = useI18n();

  return (
    <View>
      <View style={styles.head}>
        <TrendUp size={18} color={colors.flag} weight="bold" />
        <Txt font="displayBlack" size={18} color={colors.ink}>
          {t('homeTrending')}
        </Txt>
      </View>

      <View style={styles.list}>
        {DEALS.map((d) => (
          <Pressable
            key={d.key}
            accessibilityRole="button"
            accessibilityLabel={t(d.title)}
            onPress={() => router.push(d.to as never)}
            style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
          >
            <ImageBackground source={{ uri: d.image }} style={styles.photo} resizeMode="cover">
              <LinearGradient
                colors={['rgba(0,0,0,0.2)', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0.75)']}
                style={StyleSheet.absoluteFill as never}
              />
              <View style={styles.inner}>
                <View style={styles.tag}>
                  <Txt font="displayBlack" size={10} color="#FFFFFF" style={styles.tagText}>
                    {t(d.tag)}
                  </Txt>
                </View>
                <View>
                  <Txt font="displayBlack" size={21} lineHeight={24} color="#FFFFFF">
                    {t(d.title)}
                  </Txt>
                  <Txt size={13} color="rgba(255,255,255,0.9)" style={{ marginTop: 2 }}>
                    {t(d.sub)}
                  </Txt>
                </View>
                <ArrowRight size={18} color="rgba(255,255,255,0.8)" style={styles.arrow} />
              </View>
            </ImageBackground>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  list: { gap: 12 },
  tile: { borderRadius: radius.card, overflow: 'hidden' },
  photo: { minHeight: 110, justifyContent: 'space-between' },
  inner: { padding: 16, gap: 14, minHeight: 110, justifyContent: 'space-between' },
  tag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  tagText: { letterSpacing: 1 },
  arrow: { position: 'absolute', top: 16, right: 16 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
});
