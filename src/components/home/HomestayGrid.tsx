import { router } from 'expo-router';
import { Heart } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type Ag, useAg, useAgStyles } from '@/ag';
import type { ListingDTO } from '@/api/types';
import { ApiError } from '@/api/client';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { button as buttonSize, gutter, radius, useLayout } from '@/theme';

import { Photo } from '../Photo';
import { Txt } from '../Txt';

/**
 * The site's homestay quick-pick: one wide card per row, the photo beside the name, place, price
 * and a red Reserve pill (every card wide, as on the website since 2026-11-26).
 *
 * Unlike the feed cards, this button keeps the site's booking wording — it is
 * the quick-pick rail, and the site labels it `cta.book_now` here.
 */
export function HomestayGrid({ homestays }: { homestays: ListingDTO[] }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { width } = useLayout();
  const { state, toggleSaved, usingApi } = useStore();
  // Hearts flip on the press and let go once the store catches up; see useOptimisticSaved.
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  useEffect(() => setFlipped({}), [state.savedIds]);
  const isSaved = (id: string) => flipped[id] ?? state.savedIds.includes(id);
  const cardW = Math.floor(width - gutter * 2);
  const photoW = Math.floor(cardW * 0.45);
  const photoH = Math.max(170, Math.round(photoW * 0.9));

  const toggleSave = (id: string) => {
    const here = `/listing/${id}`;
    if (usingApi && !state.signedIn) {
      router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}`);
      return;
    }
    setFlipped((f) => ({ ...f, [id]: !isSaved(id) }));
    void toggleSaved(id).catch((err) => {
      setFlipped((f) => ({ ...f, [id]: state.savedIds.includes(id) }));
      if (err instanceof ApiError && err.isSupportRequired) {
        router.push(`/pass?next=${encodeURIComponent(here)}`);
      }
    });
  };

  if (!homestays.length) return null;

  return (
    <View style={styles.grid}>
      {homestays.slice(0, 4).map((h) => (
        <View key={h.id} style={[styles.card, { width: cardW }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={h.title}
            onPress={() => router.push(`/listing/${h.id}` as never)}
            style={{ width: photoW }}
          >
            <Photo uri={h.image} label={h.title} height={photoH} width={photoW} />
          </Pressable>

          <View style={styles.body}>
            <Txt font="displayBold" size={16} color={c.inkStrong} numberOfLines={2}>
              {h.title}
            </Txt>
            <Txt size={11} color={c.ink7} numberOfLines={1} style={{ marginTop: 2 }}>
              {h.location}
            </Txt>
            <View style={styles.priceRow}>
              <Txt font="displayBlack" size={14} color={c.r}>
                ₹{h.price.toLocaleString('en-IN')}
              </Txt>
              <Txt size={10} color={c.ink7}>
                {t('perHead')}
              </Txt>
            </View>

            <View style={styles.ctaRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('ctaBookNow')}
                onPress={() => router.push(`/listing/${h.id}` as never)}
                style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
              >
                <Txt font="bodyBold" size={buttonSize.small.font} color={c.onR} numberOfLines={1}>
                  {t('ctaBookNow')}
                </Txt>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: isSaved(h.id) }}
                accessibilityLabel={isSaved(h.id) ? t('unsaveStay') : t('saveStay')}
                onPress={() => toggleSave(h.id)}
                style={({ pressed }) => [styles.heartCta, pressed && styles.pressed]}
              >
                <Heart
                  size={20}
                  weight={isSaved(h.id) ? 'fill' : 'regular'}
                  color={isSaved(h.id) ? c.r : c.inkStrong}
                />
              </Pressable>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  grid: { gap: 12 },
  card: {
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.hairline,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  body: { flex: 1, padding: 12, justifyContent: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 8 },
  ctaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  cta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: buttonSize.small.height,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    backgroundColor: c.r,
  },
  heartCta: {
    width: buttonSize.small.height,
    height: buttonSize.small.height,
    borderRadius: buttonSize.small.height / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: c.outline,
    backgroundColor: c.surface,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
