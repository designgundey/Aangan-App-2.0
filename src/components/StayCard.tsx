import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AMENITIES, type Stay } from '@/data/content';
import {
  inr,
  leadRate,
  nightsBetween,
  toSearchParams,
  type Filters,
  type SearchQuery,
} from '@/data/search';
import { useI18n } from '@/i18n';
import { colors, shadow } from '@/theme';

import { Photo } from './Photo';
import { Txt } from './Txt';
import { Badge, Card, Chip, Tag, Touch } from './ui';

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
  filters,
  layout = 'row',
}: {
  stay: Stay;
  query: SearchQuery;
  /** Applied filters, so the advertised rate is one the filters allow. */
  filters?: Filters;
  layout?: 'row' | 'tile';
}) {
  const router = useRouter();
  const { t } = useI18n();

  const rate = leadRate(stay, query, filters);
  const nights = nightsBetween(query.checkIn, query.checkOut);
  const perNight = rate?.pricePerNight ?? stay.pricePerNight;
  const stayTotal = perNight * nights * query.rooms;

  const open = () =>
    router.push(`/stay/${stay.id}?${toSearchParams(query)}` as never);

  const facts = stay.amenities.slice(0, layout === 'tile' ? 3 : 2).map((id) => AMENITY_LABEL[id]);

  const priceBlock = (
    <View style={layout === 'tile' ? styles.tilePrice : styles.rowPrice}>
      {stay.strikePrice ? (
        <Txt size={11.5} color={colors.textFaint} style={styles.strike}>
          {inr(stay.strikePrice)}
        </Txt>
      ) : null}
      <Txt font="displayBlack" size={layout === 'tile' ? 18 : 16}>
        {inr(perNight)}
      </Txt>
      <Txt size={10.5} color={colors.textFaint}>
        {stay.priceUnit === 'bed' ? t('perBed') : t('perNight')}
      </Txt>
      <Txt size={10.5} color={colors.textMuted} style={{ marginTop: 1 }}>
        {inr(stayTotal)} {t('forNights', { count: nights })}
      </Txt>
    </View>
  );

  const tags = (
    <View style={styles.tagRow}>
      {rate && rate.freeCancelHours > 0 ? (
        <Badge label={t('badgeFreeCancel')} background={colors.greenTint} color={colors.green} />
      ) : null}
      {rate?.instant ? (
        <Badge label={t('badgeInstant')} background={colors.orangeSoft} color={colors.orangeInk} />
      ) : null}
      {rate && rate.left <= 2 ? (
        <Badge
          label={t('badgeLeft', { count: rate.left })}
          background={colors.orangeSoft}
          color={colors.danger}
        />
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
                <Txt font="bodyBold" size={11.5} color={colors.cream}>
                  ★ {stay.rating.toFixed(1)}
                </Txt>
              </View>
            </View>
            <Txt size={11.5} color={colors.textMuted} numberOfLines={1} style={{ marginTop: 3 }}>
              {stay.blurb} · {stay.distanceKm} km {t('fromCentre')}
            </Txt>
            <View style={styles.chipRow}>
              {facts.map((f) => (
                <Chip key={f.label} label={`${f.icon} ${f.label}`} size={10.5} />
              ))}
            </View>
            {tags}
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
              <Txt font="bodyBold" size={11} color={colors.cream}>
                ★ {stay.rating.toFixed(1)}
              </Txt>
            </View>
          </View>
          <Txt size={11.5} color={colors.textMuted} style={{ marginTop: 2 }} numberOfLines={1}>
            {stay.blurb}
          </Txt>
          <View style={styles.chipRow}>
            {facts.map((f) => (
              <Chip key={f.label} label={`${f.icon} ${f.label}`} size={10.5} />
            ))}
          </View>
          {tags}
          {priceBlock}
        </View>
      </Card>
    </Touch>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, padding: 11, alignItems: 'flex-start' },
  rowTag: { position: 'absolute', top: -9, right: 12, zIndex: 2 },
  rowBody: { flex: 1, minWidth: 0 },
  rowPrice: { marginTop: 7, alignItems: 'flex-start' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chipRow: { flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  tagRow: { flexDirection: 'row', gap: 6, marginTop: 7, flexWrap: 'wrap' },
  strike: { textDecorationLine: 'line-through' },
  ratingPill: {
    backgroundColor: colors.green,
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
    borderTopColor: colors.border,
  },
  tilePrice: { alignItems: 'flex-start' },
});
