import { router } from 'expo-router';
import { ArrowRight } from 'phosphor-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ListingDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { colors, gutter, radius, useLayout } from '@/theme';

import { Photo } from '../Photo';
import { Txt } from '../Txt';

/**
 * The site's homestay quick-pick: a two-column grid of square photos with the
 * name, place, price and a red Reserve pill.
 *
 * Unlike the feed cards, this button keeps the site's booking wording — it is
 * the quick-pick rail, and the site labels it `cta.book_now` here.
 */
export function HomestayGrid({ homestays }: { homestays: ListingDTO[] }) {
  const { t } = useI18n();
  const { width } = useLayout();
  const cardW = Math.floor((width - gutter * 2 - 12) / 2);

  if (!homestays.length) return null;

  return (
    <View style={styles.grid}>
      {homestays.slice(0, 4).map((h) => (
        <View key={h.id} style={[styles.card, { width: cardW }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={h.title}
            onPress={() => router.push(`/listing/${h.id}` as never)}
          >
            <Photo uri={h.image} label={h.title} height={cardW} width="100%" />
          </Pressable>

          <View style={styles.body}>
            <Txt font="displayBold" size={14} color={colors.ink} numberOfLines={1}>
              {h.title}
            </Txt>
            <Txt size={11} color={colors.inkSoft} numberOfLines={1} style={{ marginTop: 2 }}>
              {h.location}
            </Txt>
            <View style={styles.priceRow}>
              <Txt font="displayBlack" size={14} color={colors.pine}>
                ₹{h.price.toLocaleString('en-IN')}
              </Txt>
              <Txt size={10} color={colors.inkSoft}>
                {t('perHead')}
              </Txt>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('ctaBookNow')}
              onPress={() => router.push(`/listing/${h.id}` as never)}
              style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
            >
              <Txt font="bodyBold" size={12} color="#FFFFFF">
                {t('ctaBookNow')}
              </Txt>
              <ArrowRight size={12} color="#FFFFFF" weight="bold" />
            </Pressable>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  body: { padding: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 6 },
  cta: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.pine,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
