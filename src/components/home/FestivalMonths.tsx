import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Chip, Chips, Grid, SpotCard, useAg } from '@/ag';
import type { ListingDTO } from '@/api/types';
import { useListings } from '@/data/useListings';
import { useI18n } from '@/i18n';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Festivals Home shows at once (a 3 x 3 grid). */
const SHOW = 9;
/** Loaded so a month still finds its festivals among all of them, not just the first nine. */
const LOAD = 60;

/** Whether a festival falls in month m (0-11): its month text ("October/November") or its date. */
export function inMonth(it: Pick<ListingDTO, 'extras'>, m: number): boolean {
  const ex = (it.extras ?? {}) as Record<string, unknown>;
  const text = typeof ex.month === 'string' ? ex.month.toLowerCase() : '';
  if (text.includes(MONTHS[m].toLowerCase()) || text.split(/[^a-z]+/).includes(MONTHS[m].slice(0, 3).toLowerCase())) return true;
  for (const key of ['event_date', 'date']) {
    const v = ex[key];
    if (typeof v === 'string') {
      const d = new Date(v);
      if (!Number.isNaN(d.getTime()) && d.getMonth() === m) return true;
    }
  }
  return false;
}

/**
 * Home's festivals: a bar of months, All then January to December, that you swipe across, and the
 * festivals of the chosen month in a 3 x 3 grid of compact tiles.
 */
export function FestivalMonths() {
  const { t } = useI18n();
  const { c } = useAg();
  const [month, setMonth] = useState<number | null>(null);
  const { items } = useListings('event', { limit: LOAD });
  const shown = useMemo(
    () => (month == null ? items : items.filter((it) => inMonth(it, month))).slice(0, SHOW),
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
