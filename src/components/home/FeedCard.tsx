import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  ArrowRight,
  Coffee,
  Heart,
  Leaf,
  MapPin,
  Mountains,
  Phone,
  ShareNetwork,
  Star,
  Storefront,
  Ticket,
  type IconProps,
} from 'phosphor-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Share, StyleSheet, View } from 'react-native';

import { type Ag, type AgColours, useAg, useAgStyles } from '@/ag';
import { ApiError } from '@/api/client';
import type { ListingDTO } from '@/api/types';
import { useI18n, type StringKey } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { useStore } from '@/state/store';
import { gutter, radius, touch, useLayout } from '@/theme';

import { Photo } from '../Photo';
import { Txt } from '../Txt';

/**
 * The Instagram-post-style feed card from the site's home page
 * (frontend/src/components/FeedCard.tsx).
 */

/**
 * The icon and colour still say what kind of place this is; the words do not
 * promise something the card cannot do. Tapping any of these opens the listing
 * — it does not reserve a room or ring a driver — so only spots and
 * biodiversity, whose wording already described a navigation, keep their own.
 * Everything else says "View details", as `cardCtaKey` does on the site.
 */
const ctaFor = (
  c: AgColours,
): Record<string, { Icon: React.ComponentType<IconProps>; bg: string; fg: string; label: StringKey }> => {
  const accent = { bg: c.r, fg: c.onR };
  // Shops and cafes keep the inverted (ink) button, which flips with dark mode.
  const inverted = { bg: c.inkStrong, fg: c.page };
  return {
    homestay: { Icon: ArrowRight, ...accent, label: 'viewDetails' },
    driver: { Icon: Phone, ...accent, label: 'viewDetails' },
    shop: { Icon: Storefront, ...inverted, label: 'viewDetails' },
    cafe: { Icon: Coffee, ...inverted, label: 'viewDetails' },
    event: { Icon: Ticket, ...accent, label: 'viewDetails' },
    biodiversity: { Icon: Leaf, ...accent, label: 'ctaLearnMore' },
    spot: { Icon: Mountains, ...accent, label: 'ctaExplore' },
  };
};


export function FeedCard({ item }: { item: ListingDTO }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { state, toggleSaved, usingApi } = useStore();
  const { width } = useLayout();
  const saved = state.savedIds.includes(item.id);
  const heartScale = useRef(new Animated.Value(1)).current;
  // The heart's own copy of `saved`, flipped on the press. The store update re-renders every
  // screen that reads it, so waiting for it made the colour lag the tap; this repaints one card.
  const [liked, setLiked] = useState(saved);
  useEffect(() => setLiked(saved), [saved]);

  // Instagram-style pop: jump to full swell on the press itself, then spring back. There is no
  // ramp-up, so it reads as instant; the save runs after the animation has been handed off.
  const toggleSave = () => {
    const here = `/listing/${item.id}`;
    // Saving is an account feature. Without this the heart filled for a signed-out guest and the
    // save lived only on the phone until the next sign-in replaced it.
    if (usingApi && !state.signedIn) {
      router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}` as never);
      return;
    }
    heartScale.setValue(1.4);
    Animated.spring(heartScale, { toValue: 1, friction: 4, tension: 200, useNativeDriver: true }).start();
    setLiked(!liked);
    // A refused save is reverted by the store; `saved` then resyncs `liked`. A missing pass used
    // to revert with no word at all — send the guest where they can buy it.
    requestAnimationFrame(
      () =>
        void toggleSaved(item.id).catch((err) => {
          setLiked(saved);
          if (err instanceof ApiError && err.isSupportRequired) {
            router.push(`/pass?next=${encodeURIComponent(here)}` as never);
          }
        }),
    );
  };
  // The card spans the body's content width; its hero is square.
  const side = Math.max(160, width - gutter * 2);

  const ctas = ctaFor(c);
  const cta = ctas[item.type] ?? ctas.spot;
  const CtaIcon = cta.Icon;
  const href = `/listing/${item.id}`;
  const unit =
    item.type === 'homestay' ? t('perHead') : item.type === 'driver' ? t('perDay') : '';

  const open = () => router.push(href as never);

  const share = () => {
    // Title and link only: WhatsApp builds the image and description card from the link's
    // Open Graph tags, so repeating the description in the message would print it twice.
    const link = `${WEB_BASE}/listing/${encodeURIComponent(item.id)}`;
    void Share.share({ title: item.title, message: `${item.title}\n${link}` });
  };

  return (
    <View style={styles.card}>
      {/* Header: gradient-ringed thumbnail, place, category */}
      <View style={styles.head}>
        <LinearGradient
          colors={[c.r, c.blush2, c.fail]}
          start={{ x: 0, y: 1 }}
          end={{ x: 1, y: 0 }}
          style={styles.ring}
        >
          <View style={styles.ringInner}>
            <Photo uri={item.image} label={item.title} width={32} height={32} radius={16} />
          </View>
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={14} color={c.inkStrong} numberOfLines={1}>
            {item.location}
          </Txt>
          <Txt font="bodySemi" size={11} color={c.ink7} style={styles.kicker}>
            {String(item.type).toUpperCase()}
          </Txt>
        </View>
      </View>

      {/* Square hero with the price badge */}
      <Pressable accessibilityRole="button" accessibilityLabel={item.title} onPress={open}>
        <View style={styles.hero}>
          {/* `Photo` needs a real height, so the square is measured rather than
              expressed as an aspect ratio. */}
          <Photo uri={item.image} label={item.title} height={side} width="100%" />
          {item.price > 0 ? (
            <View style={styles.priceBadge}>
              <Txt font="displayBlack" size={14} color="#FFFFFF" /* on the dark price scrim over the photo */>
                ₹{item.price.toLocaleString('en-IN')}
                {unit ? (
                  <Txt font="bodySemi" size={12} color="rgba(255,255,255,0.8)">
                    {unit}
                  </Txt>
                ) : null}
              </Txt>
            </View>
          ) : null}
        </View>
      </Pressable>

      {/* Share · rating · save */}
      <View style={styles.actions}>
        {/* Share, rating and save are 44px buttons; as bare 20px icons they were hard to hit
            on a phone (audit 2026-11-08). */}
        <Pressable accessibilityRole="button" accessibilityLabel={t('share')} onPress={share} style={[styles.tap, { alignItems: 'flex-start' }]}>
          <ShareNetwork size={20} color={c.inkStrong} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={open}
          style={styles.ratingRow}
          accessibilityLabel={t('reviews')}
        >
          <Star
            size={18}
            color={item.review_count > 0 ? c.star : c.ink7}
            weight={item.review_count > 0 ? 'fill' : 'regular'}
          />
          {item.review_count > 0 ? (
            <Txt font="bodyBold" size={13} color={c.inkStrong}>
              {Number(item.rating).toFixed(1)}{' '}
              <Txt size={13} color={c.ink7}>
                ({item.review_count})
              </Txt>
            </Txt>
          ) : (
            <Txt font="bodySemi" size={12} color={c.ink7}>
              {t('feedNoReviews')}
            </Txt>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('save')}
          accessibilityState={{ selected: liked }}
          onPress={toggleSave}
          style={[styles.tap, styles.saveBtn, { alignItems: 'flex-end' }]}
        >
          <Animated.View style={{ transform: [{ scale: heartScale }] }}>
            <Heart
              size={22}
              color={liked ? c.r : c.inkStrong}
              weight={liked ? 'fill' : 'regular'}
            />
          </Animated.View>
        </Pressable>
      </View>

      {/* Caption */}
      <View style={styles.caption}>
        <Pressable accessibilityRole="button" onPress={open} hitSlop={{ top: 11, bottom: 11 }}>
          <Txt font="displayBlack" size={18} lineHeight={22} color={c.inkStrong} numberOfLines={1}>
            {item.title}
          </Txt>
        </Pressable>

        <View style={styles.placeRow}>
          <MapPin size={11} color={c.ink7} />
          <Txt size={12} color={c.ink7} numberOfLines={1} style={{ flex: 1 }}>
            {item.location}
          </Txt>
        </View>

        <Txt size={14} lineHeight={20} color={c.inkStrong} numberOfLines={2} style={styles.blurb}>
          {item.description}
        </Txt>

        {item.tags?.length ? (
          <Txt font="bodySemi" size={12} color={c.r} numberOfLines={1} style={styles.tags}>
            {item.tags
              .slice(0, 3)
              .map((tag) => `#${tag.replace(/-/g, '')}`)
              .join('  ')}
          </Txt>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={open}
          style={({ pressed }) => [styles.cta, { backgroundColor: cta.bg }, pressed && styles.pressed]}
        >
          <Txt font="bodyBold" size={14} color={cta.fg}>
            {t(cta.label)}
          </Txt>
          <CtaIcon size={16} color={cta.fg} />
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: {
    backgroundColor: c.surface,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: c.hairline,
    overflow: 'hidden',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  ring: { width: 40, height: 40, borderRadius: 20, padding: 2 },
  ringInner: {
    flex: 1,
    borderRadius: 18,
    backgroundColor: c.surface,
    padding: 2,
    overflow: 'hidden',
  },
  kicker: { letterSpacing: 1, marginTop: 1 },

  hero: { backgroundColor: c.soft },
  priceBadge: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },

  // paddingTop is 12 less than before because each button is now 44 tall around its icon.
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 14, paddingTop: 0 },
  tap: { minWidth: touch, minHeight: touch, justifyContent: 'center' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: touch },
  saveBtn: { marginLeft: 'auto' },

  caption: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  blurb: { marginTop: 8 },
  tags: { marginTop: 8 },
  cta: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: radius.pill,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
