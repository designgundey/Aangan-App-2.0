import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import {
  Body,
  Card,
  Chip,
  FilterPill,
  Photo,
  Rating,
  Screen,
  ScreenHeader,
  Tag,
  Touch,
  Txt,
} from '@/components';
import { listingsToPlaces } from '@/api/adapt';
import { PLACES, type Place } from '@/data/content';
import { isApiEnabled } from '@/api/client';
import { useListings } from '@/data/useListings';
import { useI18n } from '@/i18n';
import { colors, gutter, radius } from '@/theme';

/** 05 · EAT & SHOP — CAFÉS + LOCAL SHOPS */
export default function EatShopScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const [cat, setCat] = useState<Place['category']>('cafe');

  const tabs: { id: Place['category']; label: string }[] = [
    { id: 'cafe', label: t('tabCafes') },
    { id: 'restaurant', label: t('tabRestaurants') },
    { id: 'shop', label: t('tabShops') },
  ];

  // Cafés and restaurants both live under the backend's `cafe` type; shops under `shop`.
  const { items, loading, error, live } = useListings(cat === 'shop' ? 'shop' : 'cafe');
  // Seed content is for the no-server demo only. A *failed* fetch against a configured
  // server must show nothing and say so — not fixtures a tester will file bugs against.
  const source = isApiEnabled() ? listingsToPlaces(items) : PLACES;

  // Only a live listing has a detail page; a bundled demo place has no id the server knows.
  const open = (id: string) => {
    if (isApiEnabled()) router.push(`/listing/${id}` as never);
  };

  const list = source.filter((p) => p.category === cat);
  // The pass note counts places that actually carry a member deal. It used to count whatever
  // was on screen and call them "verified shops" — on the Cafés tab that was the café count
  // under a shop label, and nothing in the catalogue is verified at all.
  const withDeals = list.filter((p) => p.deal);
  const hero = list.find((p) => p.featured);
  const rest = list.filter((p) => !p.featured);

  return (
    <Screen>
      <ScreenHeader />
      <View style={styles.header}>
        <Txt font="displayBlack" size={24} style={{ letterSpacing: -0.5 }}>
          {t('eatShopTitle')}
        </Txt>
        <View style={styles.tabs}>
          {tabs.map((tab) => (
            <FilterPill
              key={tab.id}
              label={tab.label}
              active={cat === tab.id}
              onPress={() => setCat(tab.id)}
            />
          ))}
        </View>
      </View>

      <Body bottomPad={30} contentContainerStyle={{ gap: 12, paddingTop: 14 }}>
        {loading && list.length === 0 ? (
          <ActivityIndicator color={colors.green} style={{ marginTop: 18 }} />
        ) : null}

        {!loading && list.length === 0 ? (
          <Txt size={12.5} color={colors.textMuted} center style={{ marginTop: 18 }}>
            {error ? t('placesUnavailable') : t('placesEmpty')}
          </Txt>
        ) : null}

        {hero ? (
          <Touch
            accessibilityRole="button"
            accessibilityLabel={hero.name}
            onPress={() => open(hero.id)}
          >
          <Card style={styles.hero}>
            <View>
              <Photo uri={hero.photo} label={hero.photoLabel} height={110} />
              {hero.deal ? <Tag label={hero.deal} style={styles.heroTag} /> : null}
            </View>
            <View style={styles.heroBody}>
              <View style={styles.rowBetween}>
                <Txt font="displayBold" size={15} style={{ flex: 1 }} numberOfLines={1}>
                  {hero.name}
                </Txt>
                <Rating value={hero.rating} size={12} newLabel={t('ratingNew')} />
              </View>
              <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
                {hero.meta}
              </Txt>
            </View>
          </Card>
          </Touch>
        ) : null}

        {rest.map((p) => (
          <Touch
            key={p.id}
            accessibilityRole="button"
            accessibilityLabel={p.name}
            onPress={() => open(p.id)}
          >
          <Card style={styles.row}>
            <Photo uri={p.photo} label={p.photoLabel} width={88} height={80} radius={14} />
            <View style={styles.rowBody}>
              <View style={styles.rowBetween}>
                <Txt font="displayBold" size={14} style={{ flex: 1 }} numberOfLines={1}>
                  {p.name}
                </Txt>
                <Rating value={p.rating} size={12} newLabel={t('ratingNew')} />
              </View>
              <Txt size={11.5} color={colors.textMuted} style={{ marginTop: 2 }}>
                {p.meta}
              </Txt>
              {p.chips ? (
                <View style={styles.chipRow}>
                  {p.chips.map((c) => (
                    <Chip key={c} label={c} size={10.5} />
                  ))}
                </View>
              ) : null}
            </View>
          </Card>
          </Touch>
        ))}

        {/* The number here was the literal 28, on every build and whatever the catalogue held.
            It is now what is actually on screen — and the note is dropped entirely when that is
            nothing, rather than advertising a network that is not there yet. */}
        {withDeals.length > 0 ? (
          <View style={styles.note}>
            <Txt size={12} lineHeight={18} color={colors.green}>
              <Txt font="bodyBold" size={12} color={colors.green}>
                {withDeals.length} {t('shopsAcceptPass')}
              </Txt>{' '}
              {t('shopsAcceptPassBody')}
            </Txt>
          </View>
        ) : null}
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: gutter, paddingTop: 6 },
  tabs: { flexDirection: 'row', gap: 8, marginTop: 12 },
  hero: { overflow: 'hidden' },
  heroTag: { position: 'absolute', top: 10, left: 12 },
  heroBody: { paddingHorizontal: 15, paddingTop: 11, paddingBottom: 13 },
  row: { flexDirection: 'row', gap: 12, padding: 11, alignItems: 'center' },
  rowBody: { flex: 1, minWidth: 0 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chipRow: { flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  note: {
    backgroundColor: colors.greenTint,
    borderRadius: radius.cardSm,
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
});
