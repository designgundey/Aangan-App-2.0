import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ArrowRight, TrendUp } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, View } from 'react-native';

import { useAg } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { listPromotions } from '@/api/endpoints';
import { useI18n, type StringKey } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { radius } from '@/theme';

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

type Deal = { key: string; to: string; image: string; tag: string; title: string; sub: string };

export function DealsStrip() {
  const { c } = useAg();
  const { t } = useI18n();

  // The cards an admin switched on (GET /api/promotions). With none on, or the server unreachable,
  // the strip is hidden: a built-in "25% OFF" nobody offers is worse than no strip. The built-in
  // three above are only for the offline demo, which has no server at all.
  const [remote, setRemote] = useState<Deal[] | null>(null);
  useEffect(() => {
    if (!isApiEnabled()) return;
    const controller = new AbortController();
    listPromotions(controller.signal)
      .then((items) =>
        setRemote(
          items.map((p) => ({
            key: p.id,
            to: p.link,
            image: fixMediaUrl(p.image),
            tag: p.tag,
            title: p.title,
            sub: p.subtitle,
          }))
        )
      )
      .catch(() => setRemote([]));
    return () => controller.abort();
  }, []);

  const deals: Deal[] = isApiEnabled()
    ? remote ?? []
    : DEALS.map((d) => ({
      key: d.key,
      to: d.to,
      image: d.image,
      tag: t(d.tag),
      title: t(d.title),
      sub: t(d.sub),
    }));

  if (deals.length === 0) return null;

  return (
    <View>
      <View style={styles.head}>
        <TrendUp size={18} color={c.fail} weight="bold" />
        <Txt font="displayBlack" size={18} color={c.inkStrong}>
          {t('homeTrending')}
        </Txt>
      </View>

      <View style={styles.list}>
        {deals.map((d) => (
          <Pressable
            key={d.key}
            accessibilityRole="button"
            accessibilityLabel={d.title}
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
                  <Txt font="displayBlack" size={10} color="#FFFFFF" /* on the photo */ style={styles.tagText}>
                    {d.tag}
                  </Txt>
                </View>
                <View>
                  <Txt font="displayBlack" size={21} lineHeight={24} color="#FFFFFF" /* on the photo */>
                    {d.title}
                  </Txt>
                  <Txt size={13} color="rgba(255,255,255,0.9)" style={{ marginTop: 2 }}>
                    {d.sub}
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
