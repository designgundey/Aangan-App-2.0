import type { ListingDTO } from '@/api/types';

/** Festival months and dates for Home's festival bars (no UI here, so tests load it plain). */
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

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
 * The big date on a festival's bar: its day over the month when it has a date ("14" / "OCT"),
 * else the month it falls in, with where a span ends under it ("OCT" / "to NOV").
 */
export function festDate(it: Pick<ListingDTO, 'extras'>): { big: string; small: string } {
  const ex = (it.extras ?? {}) as Record<string, unknown>;
  for (const key of ['event_date', 'date']) {
    const v = ex[key];
    if (typeof v === 'string') {
      const d = new Date(v);
      if (!Number.isNaN(d.getTime())) return { big: String(d.getDate()), small: MONTHS[d.getMonth()].slice(0, 3).toUpperCase() };
    }
  }
  const months = MONTHS.map((_, m) => m).filter((m) => inMonth({ extras: { month: ex.month } } as Pick<ListingDTO, 'extras'>, m));
  if (!months.length) return { big: '•', small: '' };
  const abbr = (m: number) => MONTHS[m].slice(0, 3).toUpperCase();
  // A span over the new year (December/January) ends in January, not December.
  const end = months.length > 1 ? (months.includes(0) && months.includes(11) ? 0 : months[months.length - 1]) : null;
  const start = end === 0 && months.includes(11) ? 11 : months[0];
  return { big: abbr(start), small: end != null && end !== start ? `to ${abbr(end)}` : '' };
}


/**
 * How many months from `now` until a festival next comes round (0 = this month), for listing the
 * soonest first. A festival with no month or date goes last.
 */
export function monthsAway(it: Pick<ListingDTO, 'extras'>, now: Date): number {
  const here = now.getMonth();
  const hits = MONTHS.map((_, m) => m).filter((m) => inMonth(it, m));
  if (!hits.length) return 12;
  return Math.min(...hits.map((m) => (m - here + 12) % 12));
}
