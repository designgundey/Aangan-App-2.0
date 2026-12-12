import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AgText, Chip, Chips, Icon, listingHref, Press, useAg } from '@/ag';
import type { ListingDTO } from '@/api/types';
import { useListings } from '@/data/useListings';
import { useI18n } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';

import { festDate, inMonth, monthsAway, MONTHS } from './festDate';

export { festDate, inMonth } from './festDate';

/** Festivals Home shows at once, one bar each. */
const SHOW = 6;
/** Loaded so a month still finds its festivals among all of them, not just the first nine. */
const LOAD = 60;

/** One festival as a bar: the big date, then its name and place, and its photo at the end. */
function FestBar({ it }: { it: ListingDTO }) {
  const { c } = useAg();
  const d = festDate(it);
  const photo = fixMediaUrl(it.image);
  return (
    <Press accessibilityRole="link" accessibilityLabel={`${it.title}, ${d.big} ${d.small}`.trim()} onPress={() => router.push(listingHref(it) as never)}
      style={[styles.bar, { backgroundColor: c.surface, borderColor: c.hairline }]} testID={`event-tile-${it.id}`}>
      <View style={[styles.date, { backgroundColor: c.rTint }]}>
        <AgText style={[styles.big, { color: c.rInk }]} numberOfLines={1} adjustsFontSizeToFit>{d.big}</AgText>
        {d.small ? <AgText style={[styles.small, { color: c.rInk }]} numberOfLines={1}>{d.small}</AgText> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <AgText variant="lead" numberOfLines={2} style={{ fontSize: 16, lineHeight: 21 }}>{it.title}</AgText>
        {it.location ? (
          <View style={styles.place}>
            <Icon name="pin" size={13} color={c.inkMuted} />
            <AgText variant="small" color={c.inkMuted} numberOfLines={1} style={{ flexShrink: 1, fontSize: 13 }}>{String(it.location)}</AgText>
          </View>
        ) : null}
      </View>
      {photo ? <Image source={{ uri: photo }} style={styles.photo} accessibilityIgnoresInvertColors /> : null}
    </Press>
  );
}

/**
 * Home's festivals: a bar of months, All then January to December, that you swipe across, and the
 * festivals of the chosen month, each a bar with its date in big type (FestBar).
 */
export function FestivalMonths() {
  const { t } = useI18n();
  const { c } = useAg();
  const [month, setMonth] = useState<number | null>(null);
  const { items } = useListings('event', { limit: LOAD });
  const shown = useMemo(
    // All: the soonest first, from this month on.
    () => (month == null ? [...items].sort((a, b) => monthsAway(a, new Date()) - monthsAway(b, new Date())) : items.filter((it) => inMonth(it, month))).slice(0, SHOW),
    [items, month],
  );

  return (
    <View style={styles.wrap}>
      <Chips scroll>
        <Chip label={t('filterAll')} on={month == null} onPress={() => setMonth(null)} testID="fest-month-all" />
        {MONTHS.map((name, i) => (
          <Chip key={name} label={name.slice(0, 3)} on={month === i} onPress={() => setMonth(month === i ? null : i)} testID={`fest-month-${i}`} />
        ))}
      </Chips>
      {shown.length ? (
        <View style={{ gap: 10 }}>{shown.map((it) => <FestBar key={it.id} it={it} />)}</View>
      ) : (
        <AgText variant="small" color={c.inkMuted} style={styles.empty} testID="fest-month-empty">{t('homeNoFestMonth')}</AgText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  empty: { paddingVertical: 16, textAlign: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, borderRadius: 20, borderWidth: 1 },
  date: { width: 68, height: 68, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  big: { fontSize: 26, lineHeight: 30, fontFamily: 'NotoSans_600SemiBold', letterSpacing: -0.5 },
  small: { fontSize: 11, lineHeight: 14, fontFamily: 'NotoSans_600SemiBold', letterSpacing: 0.6 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  photo: { width: 56, height: 56, borderRadius: 14 },
});
