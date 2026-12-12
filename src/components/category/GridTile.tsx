import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ArrowRight } from 'phosphor-react-native/src/icons/ArrowRight';
import { MapPin } from 'phosphor-react-native/src/icons/MapPin';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type Ag, useAg, useAgStyles } from '@/ag';
import type { ListingDTO } from '@/api/types';
import { useI18n, type StringKey } from '@/i18n';
import { button as buttonSize, radius } from '@/theme';

import { Photo } from '../Photo';
import { Txt } from '../Txt';

/**
 * A result tile from the site's Instagram-Explore-style grid
 * (frontend/src/pages/Category.tsx `gridTiles`): a square photo with the title
 * and place washed over its foot, a price badge in the corner, and a red button
 * underneath.
 *
 * The button wording comes from the same rule as the feed card's — a tile opens
 * the listing, so only spots and biodiversity keep their own verbs.
 */
const CTA_LABEL: Record<string, StringKey> = {
  spot: 'ctaExplore',
  biodiversity: 'ctaLearnMore',
};

/** The site's badge rule: a price if there is one, then an entry fee, then a hint. */
function priceBadge(item: ListingDTO, t: (k: StringKey) => string): string {
  if (item.price > 0) return `₹${item.price.toLocaleString('en-IN')}`;
  const fee = item.extras?.entry_fee;
  if (typeof fee === 'string' && fee) return fee;
  if (item.type === 'spot' || item.type === 'biodiversity' || item.type === 'event') {
    return t('entryVaries');
  }
  // A host who has not set a rate yet (website: common.price_on_request).
  if (item.type === 'homestay' || item.type === 'driver' || item.type === 'guide') return t('priceOnRequest');
  return '';
}

export function GridTile({
  item,
  width,
  searchParams,
}: {
  item: ListingDTO;
  width: number;
  /** Canonical stay-search query, retained when a result becomes a booking. */
  searchParams?: string;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const badge = priceBadge(item, t);
  const open = () => {
    const suffix = searchParams ? `?${searchParams}` : '';
    // Homestays own the date-aware detail route. Opening it directly avoids an intermediate
    // redirect that would otherwise lose the selected check-in/check-out range.
    const path = item.type === 'homestay' ? `/stay/${item.id}${suffix}` : `/listing/${item.id}`;
    router.push(path as never);
  };

  return (
    <View style={[styles.tile, { width }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={item.title} onPress={open} testID={`grid-tile-${item.id}`}>
        <View>
          <Photo uri={item.image} label={item.title} height={width} width="100%" />
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.1)', 'rgba(0,0,0,0.7)']}
            style={StyleSheet.absoluteFill as never}
          />

          <View style={styles.caption}>
            <Txt font="displayBlack" size={13} lineHeight={16} color="#FFFFFF" /* on the photo */ numberOfLines={2}>
              {item.title}
            </Txt>
            <View style={styles.placeRow}>
              <MapPin size={10} color="rgba(255,255,255,0.9)" />
              <Txt size={10} color="rgba(255,255,255,0.9)" numberOfLines={1} style={{ flex: 1 }}>
                {item.location}
              </Txt>
            </View>
          </View>

          {badge ? (
            <View style={styles.badge}>
              <Txt font="displayBlack" size={11} color="#FFFFFF" /* on the photo */ numberOfLines={1}>
                {badge}
              </Txt>
            </View>
          ) : null}
        </View>
      </Pressable>

      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          onPress={open}
          style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
        >
          <Txt font="bodyBold" size={buttonSize.small.font} color={c.onR} numberOfLines={1}>
            {t(CTA_LABEL[item.type] ?? 'viewDetails')}
          </Txt>
          <ArrowRight size={12} color={c.onR} weight="bold" />
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  tile: {
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.hairline,
    overflow: 'hidden',
  },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 10 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    maxWidth: '75%',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  footer: { padding: 10 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: buttonSize.small.height,
    borderRadius: radius.pill,
    backgroundColor: c.r,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
