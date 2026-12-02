import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { type Ag, useAg, useAgStyles } from '@/ag';
import { AMENITIES, type Stay } from '@/data/content';
import {
  inr,
  nightsBetween,
  toSearchParams,
  type Filters,
  type SearchQuery,
} from '@/data/search';
import { useI18n } from '@/i18n';
import { shadow } from '@/theme';

import { Photo } from './Photo';
import { Txt } from './Txt';
import { Card, Chip, Tag, Touch } from './ui';

const AMENITY_LABEL = Object.fromEntries(AMENITIES.map((a) => [a.id, a])) as Record<
  string,
  { label: string; icon: string }
>;

/**
 * A search result. `layout` follows the viewport: a horizontal row on a phone
 * (the design's `03` screen) and a vertical tile in the desktop grid.
 */
export function StayCard({
  stay,
  query,
  layout = 'row',
}: {
  stay: Stay;
  query: SearchQuery;
  layout?: 'row' | 'tile';
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const { t } = useI18n();

  const nights = nightsBetween(query.checkIn, query.checkOut);
  const perNight = stay.pricePerNight;

  const open = () =>
    router.push(`/stay/${stay.id}?${toSearchParams(query)}` as never);

  const facts = stay.amenities.slice(0, layout === 'tile' ? 3 : 2).map((id) => AMENITY_LABEL[id]);

  // The provider's own nightly price, shown once. No struck-through "was" figure and no
  // "only 2 left": the backend stores no inventory count, so the badge that used to sit here
  // was a constant on every listing in the catalogue.
  const priceBlock = (
    <View style={layout === 'tile' ? styles.tilePrice : styles.rowPrice}>
      <Txt font="displayBlack" size={layout === 'tile' ? 18 : 16}>
        {inr(perNight)}
      </Txt>
      <Txt size={10.5} color={c.inkFaint}>
        {t('perHead')}
      </Txt>
      {nights > 0 ? (
        <Txt size={10.5} color={c.inkMuted} style={{ marginTop: 1 }}>
          {t('forNights', { count: nights })}
        </Txt>
      ) : null}
    </View>
  );

  if (layout === 'tile') {
    return (
      <Touch accessibilityRole="button" accessibilityLabel={stay.name} onPress={open}>
        <Card style={[styles.tile, shadow.card]}>
          <View>
            <Photo uri={stay.photo} label={stay.photoLabel} height={150} />
            {stay.badge ? <Tag label={stay.badge} size={10} style={styles.tileTag} /> : null}
          </View>
          <View style={styles.tileBody}>
            <View style={styles.between}>
              <Txt font="displayBold" size={15} style={{ flex: 1 }} numberOfLines={1}>
                {stay.shortName}
              </Txt>
              <View style={styles.ratingPill}>
                <Txt font="bodyBold" size={11.5} color={c.onR}>
                  {stay.rating > 0 ? `★ ${stay.rating.toFixed(1)}` : t('ratingNew')}
                </Txt>
              </View>
            </View>
            <Txt size={11.5} color={c.inkMuted} numberOfLines={1} style={{ marginTop: 3 }}>
              {stay.distanceKm > 0
                ? `${stay.blurb} · ${stay.distanceKm} km ${t('fromCentre')}`
                : stay.blurb}
            </Txt>
            <View style={styles.chipRow}>
              {facts.map((f) => (
                <Chip key={f.label} label={`${f.icon} ${f.label}`} size={10.5} />
              ))}
            </View>
            <View style={styles.tileFoot}>{priceBlock}</View>
          </View>
        </Card>
      </Touch>
    );
  }

  return (
    <Touch accessibilityRole="button" accessibilityLabel={stay.name} onPress={open}>
      <Card style={styles.row}>
        {stay.badge ? <Tag label={stay.badge} size={10} style={styles.rowTag} /> : null}
        <Photo uri={stay.photo} label="photo" width={104} height={124} radius={14} />
        <View style={styles.rowBody}>
          <View style={styles.between}>
            <Txt font="displayBold" size={14.5} style={{ flex: 1 }} numberOfLines={1}>
              {stay.shortName}
            </Txt>
            <View style={styles.ratingPill}>
              <Txt font="bodyBold" size={11} color={c.onR}>
                {stay.rating > 0 ? `★ ${stay.rating.toFixed(1)}` : t('ratingNew')}
              </Txt>
            </View>
          </View>
          <Txt size={11.5} color={c.inkMuted} style={{ marginTop: 2 }} numberOfLines={1}>
            {stay.blurb}
          </Txt>
          <View style={styles.chipRow}>
            {facts.map((f) => (
              <Chip key={f.label} label={`${f.icon} ${f.label}`} size={10.5} />
            ))}
          </View>
          {priceBlock}
        </View>
      </Card>
    </Touch>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, padding: 11, alignItems: 'flex-start' },
  rowTag: { position: 'absolute', top: -9, right: 12, zIndex: 2 },
  rowBody: { flex: 1, minWidth: 0 },
  rowPrice: { marginTop: 7, alignItems: 'flex-start' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chipRow: { flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  tagRow: { flexDirection: 'row', gap: 6, marginTop: 7, flexWrap: 'wrap' },
  strike: { textDecorationLine: 'line-through' },
  ratingPill: {
    backgroundColor: c.r,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  tile: { overflow: 'hidden' },
  tileTag: { position: 'absolute', top: 10, left: 12 },
  tileBody: { paddingHorizontal: 14, paddingTop: 11, paddingBottom: 13 },
  tileFoot: {
    marginTop: 11,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: c.hairline,
  },
  tilePrice: { alignItems: 'flex-start' },
});
