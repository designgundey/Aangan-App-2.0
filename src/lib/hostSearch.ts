/**
 * A business's search over its own bookings, listings and notifications, as the website's
 * SearchSheet (components/SearchSheet.tsx HostResults): every word typed must appear in one of the
 * fields, ignoring case, accents and punctuation, so "Rabi's" finds "rabis homestay".
 */

/** Lower-case and without accents or punctuation. */
export const fold = (v: unknown): string =>
  String(v ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, '');

/** Whether every word of `q` is somewhere in the fields. Nothing typed matches nothing. */
export function hit(q: string, ...fields: unknown[]): boolean {
  const words = fold(q).split(/\s+/).filter(Boolean);
  const hay = fields.map(fold).join(' ');
  return words.length > 0 && words.every((w) => hay.includes(w));
}

/** How many of each group are shown before "+N more" (website GROUP_MAX). */
export const GROUP_MAX = 5;

/** The recent searches kept on the phone (website RECENT_MAX). */
export const RECENT_MAX = 6;

/** A new search at the front of the recent list, without repeats (any case), at most RECENT_MAX. */
export function addRecent(list: string[], term: string): string[] {
  const v = term.trim();
  if (!v) return list;
  return [v, ...list.filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, RECENT_MAX);
}
