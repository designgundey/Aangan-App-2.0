/**
 * What the host's My Listings and Business profile screens work out from their listings, as the
 * website's pages/MyListings.tsx and pages/ProviderProfile.tsx do.
 */

type L = { id?: string; type?: string; provider_id?: string; created_at?: string; extras?: Record<string, unknown> | null };

/** The listing's priced offers, by kind: what the card counts ("Rooms · 3"). */
export const OFFER_FIELD: Record<string, string> = { homestay: 'rooms', cafe: 'menu', shop: 'goods', guide: 'services', driver: 'routes' };

export type TakingFilter = 'all' | 'on' | 'off';

/** A listing takes bookings unless its own switch is off (extras.available === false). */
export const isTaking = (l: L) => (l.extras ?? {}).available !== false;

/** How many offers a listing has (rooms, menu, goods, services or routes). */
export function offerCount(l: L): number {
  const v = (l.extras ?? {})[OFFER_FIELD[String(l.type)] ?? ''];
  return Array.isArray(v) ? v.length : 0;
}

/** How many photos a listing has. */
export function photoCount(l: L): number {
  const v = (l.extras ?? {}).images;
  return Array.isArray(v) ? v.length : 0;
}

/**
 * The listings grouped by kind, the business's own kind first, newest first within a kind, kept to
 * the filter (all, taking bookings, not taking bookings). Kinds with nothing in them are left out.
 */
export function groupListings<T extends L>(listings: T[], businessType: string, filter: TakingFilter = 'all'): [string, T[]][] {
  const shown = listings
    .filter((l) => filter === 'all' || (filter === 'on') === isTaking(l))
    .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')));
  const byKind = new Map<string, T[]>();
  if (businessType) byKind.set(businessType, []);
  for (const l of shown) byKind.set(String(l.type ?? ''), [...(byKind.get(String(l.type ?? '')) ?? []), l]);
  return [...byKind.entries()].filter(([, g]) => g.length > 0);
}

/** Languages a host picks from: the four the website is offered in. Saved as these English names. */
export const HOST_LANGUAGES = ['English', 'Hindi', 'Nepali', 'Bengali'];

/** The saved list, with a known language in its usual spelling ("nepali" -> "Nepali") and no repeats. */
export const splitLangs = (v: unknown): string[] => [
  ...new Set(
    String(v ?? '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => HOST_LANGUAGES.find((l) => l.toLowerCase() === x.toLowerCase()) || x)
  ),
];

/** The four languages, then any saved earlier outside them (kept as a chip). */
export function languageOptions(selected: string[]): string[] {
  const known = (x: string) => HOST_LANGUAGES.some((l) => l.toLowerCase() === x.toLowerCase());
  return [...HOST_LANGUAGES, ...selected.filter((x) => !known(x))];
}

/** Years of experience to pick from: 0-40, plus an older saved value above that (the server takes up to 80). */
export function experienceOptions(current: unknown): number[] {
  const opts = Array.from({ length: 41 }, (_, i) => i);
  const n = Number(current);
  if (current !== '' && current != null && Number.isInteger(n) && n > 40 && n <= 80) opts.push(n);
  return opts;
}

/** The last ten digits of a phone number, to tell whether WhatsApp is the same number. */
export const last10 = (v: unknown) => String(v ?? '').replace(/\D/g, '').slice(-10);
