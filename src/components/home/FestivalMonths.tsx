import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Grid, SpotCard, useAg } from '@/ag';
import { useListings } from '@/data/useListings';
import { useI18n } from '@/i18n';

import { inMonth, monthsAway } from './festDate';
import { MonthTimeline, monthStops } from './MonthTimeline';

export { inMonth } from './festDate';

/** Festivals Home shows at once (a 3 x 3 grid). */
const SHOW = 9;
/** Loaded so a month still finds its festivals among all of them, not just the first nine. */
const LOAD = 60;

/**
 * Home's festivals: a month timeline (MonthTimeline: All, then the next twelve months), and the
 * festivals of the chosen month in a 3 x 3 grid of compact tiles, soonest first.
 */
export function FestivalMonths() {
  const { t } = useI18n();
  const { c } = useAg();
  // The timeline's stops: All, then this month and the eleven after it.
  const stops = useMemo(() => monthStops(new Date(), t('filterAll')), [t]);
  const [pick, setPick] = useState(0);
  const month = stops[pick]?.month ?? null;
  const { items } = useListings('event', { limit: LOAD });
  const shown = useMemo(
    // All: the soonest first, from this month on.
    () => (month == null ? [...items].sort((a, b) => monthsAway(a, new Date()) - monthsAway(b, new Date())) : items.filter((it) => inMonth(it, month))).slice(0, SHOW),
    [items, month],
  );

  return (
    <View style={styles.wrap}>
      <MonthTimeline stops={stops} selected={pick} onSelect={setPick}
        countFor={(st) => (st.month == null ? items.length : items.filter((it) => inMonth(it, st.month as number)).length)}
        countText={(n) => (n === 1 ? t('homeFestOne') : t('homeFestMany', { n }))} />
      {shown.length ? (
        <Grid items={shown} n={3} gap={8} render={(it) => <SpotCard it={it} compact testID={`event-tile-${it.id}`} />} />
      ) : (
        <AgText variant="small" color={c.inkMuted} style={styles.empty} testID="fest-month-empty">{t('homeNoFestMonth')}</AgText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  empty: { paddingVertical: 16, textAlign: 'center' },
});
