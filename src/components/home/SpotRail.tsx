import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Mountains } from 'phosphor-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { ListingDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { colors, gutter, radius, useLayout } from '@/theme';

import { Photo } from '../Photo';
import { Txt } from '../Txt';

/**
 * The site's Featured Spots rail: a horizontal scroller of 4:5 photo tiles with
 * the place, the title and an Explore pill over a dark wash.
 *
 * The site's md+ arrow buttons are desktop-only (`hidden md:flex`), so there is
 * nothing to carry over here — the rail is swiped.
 */
export function SpotRail({ spots }: { spots: ListingDTO[] }) {
  const { t } = useI18n();
  const { width } = useLayout();
  // The site shows `w-[70%]` of the viewport per tile at phone width, so a
  // little of the next one always shows and the rail reads as scrollable.
  const cardW = Math.round((width - gutter * 2) * 0.7);
  const cardH = Math.round((cardW * 5) / 4);

  if (!spots.length) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.rail}
      // Bleeds to the screen edge while keeping the first tile on the gutter.
      style={{ marginHorizontal: -gutter }}
    >
      {spots.map((s) => (
        <Pressable
          key={s.id}
          accessibilityRole="button"
          accessibilityLabel={s.title}
          onPress={() => router.push(`/listing/${s.id}` as never)}
          style={({ pressed }) => [
            styles.card,
            { width: cardW, height: cardH },
            pressed && styles.pressed,
          ]}
        >
          <Photo uri={s.image} label={s.title} height={cardH} width="100%" />
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.1)', 'rgba(0,0,0,0.7)']}
            style={StyleSheet.absoluteFill as never}
          />
          <View style={styles.caption}>
            <Txt size={10} color="rgba(255,255,255,0.9)" style={styles.place} numberOfLines={1}>
              {s.location.toUpperCase()}
            </Txt>
            <Txt font="displayBlack" size={19} lineHeight={22} color="#FFFFFF" numberOfLines={2}>
              {s.title}
            </Txt>
            <View style={styles.pill}>
              <Mountains size={12} color={colors.pine} />
              <Txt font="bodyBold" size={12} color={colors.pine}>
                {t('ctaExplore')}
              </Txt>
            </View>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rail: { gap: 12, paddingHorizontal: gutter, paddingBottom: 8 },
  card: {
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
  },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14 },
  place: { letterSpacing: 1.4, marginBottom: 2 },
  pill: {
    marginTop: 10,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: '#FFFFFF',
  },
  pressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
});
