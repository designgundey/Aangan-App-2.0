/**
 * Search, filtering and sorting for the stays funnel.
 *
 * The search itself lives in the URL rather than in React state, so a results
 * page can be linked, bookmarked, refreshed and shared — the difference
 * between an app that happens to render in a browser and an actual website.
 */

import { AMENITIES, STAYS, type AmenityId, type PropertyType, type Stay } from './content';

/* ── Dates ───────────────────────────────────────────────────────────────── */

/** `YYYY-MM-DD` in local time. Avoids the UTC shift `toISOString()` introduces. */
export function toISODate(d: Date): string {
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function fromISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number): Date {
  const next = new Date(d);
  next.setDate(next.getDate() + n);
  return next;
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const ms = fromISODate(checkOut).getTime() - fromISODate(checkIn).getTime();
  return Math.max(1, Math.round(ms / 86_400_000));
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = {}): string {
  return fromISODate(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...opts,
  });
}

export function formatDateLong(iso: string): string {
  return fromISODate(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** "12–14 Apr" — the compact range the booking cards already use. */
export function formatRange(checkIn: string, checkOut: string): string {
  const a = fromISODate(checkIn);
  const b = fromISODate(checkOut);
  const sameMonth = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
  return sameMonth
    ? `${a.getDate()}–${formatDate(checkOut)}`
    : `${formatDate(checkIn)} – ${formatDate(checkOut)}`;
}

/**
 * A booking's dates for cards, as the website's formatTripDates: `20 - 22 Aug 2026`,
 * `28 Aug - 2 Sep 2026`, or one day `20 Aug 2026`. Full ISO timestamps are fine (only the date
 * part is used). Empty when there is no check-in; the raw value when it cannot be read.
 */
export function formatTripDates(checkIn?: string | null, checkOut?: string | null): string {
  const a = (checkIn || '').slice(0, 10);
  const b = (checkOut || '').slice(0, 10);
  const parse = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    if (!y || !m || !d) return null;
    const t = new Date(y, m - 1, d);
    return Number.isNaN(t.getTime()) ? null : t;
  };
  const start = parse(a);
  if (!start) return checkIn || '';
  const end = b && b !== a ? parse(b) : null;
  const month = (t: Date) => t.toLocaleDateString('en-IN', { month: 'short' });
  const day = (t: Date) => `${t.getDate()} ${month(t)}`;
  const body = !end
    ? day(start)
    : start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()
      ? `${start.getDate()} - ${end.getDate()} ${month(start)}`
      : `${day(start)} - ${day(end)}`;
  return `${body} ${(end ?? start).getFullYear()}`;
}

/* ── Query ───────────────────────────────────────────────────────────────── */

export type SortId = 'popular' | 'priceLow' | 'priceHigh' | 'rating' | 'distance';

export const SORTS: { id: SortId; label: string }[] = [
  { id: 'popular', label: 'Popularity' },
  { id: 'priceLow', label: 'Price — low to high' },
  { id: 'priceHigh', label: 'Price — high to low' },
  { id: 'rating', label: 'Guest rating' },
  { id: 'distance', label: 'Distance from Mall Rd' },
];

export const DESTINATIONS = [
  'Darjeeling',
  'Ghoom',
  'Kurseong',
  'Lebong',
  'Jalapahar',
  'Tiger Hill',
];

export type SearchQuery = {
  dest: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  rooms: number;
};

export type Filters = {
  minPrice: number;
  maxPrice: number;
  amenities: AmenityId[];
  propertyTypes: PropertyType[];
  minRating: number;
  sort: SortId;
};

export const PRICE_FLOOR = 0;
export const PRICE_CEIL = 5000;

export function defaultQuery(): SearchQuery {
  const checkIn = addDays(startOfDay(new Date()), 7);
  return {
    dest: 'Darjeeling',
    checkIn: toISODate(checkIn),
    checkOut: toISODate(addDays(checkIn, 2)),
    adults: 2,
    children: 0,
    rooms: 1,
  };
}

export function defaultFilters(): Filters {
  return {
    minPrice: PRICE_FLOOR,
    maxPrice: PRICE_CEIL,
    amenities: [],
    propertyTypes: [],
    minRating: 0,
    sort: 'popular',
  };
}

type Params = Record<string, string | string[] | undefined>;

function one(params: Params, key: string): string | undefined {
  const v = params[key];
  return Array.isArray(v) ? v[0] : v;
}

function int(params: Params, key: string, fallback: number): number {
  const n = Number(one(params, key));
  return Number.isFinite(n) ? n : fallback;
}

/** Read a search out of route params, falling back to a sensible default. */
export function queryFromParams(params: Params): SearchQuery {
  const base = defaultQuery();
  const checkIn = one(params, 'in') ?? base.checkIn;
  let checkOut = one(params, 'out') ?? base.checkOut;
  // A stale or hand-edited URL can put check-out on or before check-in.
  if (fromISODate(checkOut) <= fromISODate(checkIn)) {
    checkOut = toISODate(addDays(fromISODate(checkIn), 1));
  }
  return {
    dest: one(params, 'dest') ?? base.dest,
    checkIn,
    checkOut,
    adults: Math.max(1, int(params, 'adults', base.adults)),
    children: Math.max(0, int(params, 'children', 0)),
    rooms: Math.max(1, int(params, 'rooms', base.rooms)),
  };
}

export function filtersFromParams(params: Params): Filters {
  const base = defaultFilters();
  const list = (key: string) => (one(params, key) ?? '').split(',').filter(Boolean);
  const amenityIds = new Set(AMENITIES.map((a) => a.id as string));
  const sort = one(params, 'sort');
  return {
    minPrice: Math.max(PRICE_FLOOR, int(params, 'min', base.minPrice)),
    maxPrice: Math.min(PRICE_CEIL, int(params, 'max', base.maxPrice)),
    amenities: list('amen').filter((a) => amenityIds.has(a)) as AmenityId[],
    propertyTypes: list('type').filter((t): t is PropertyType =>
      ['homestay', 'hostel', 'boutique'].includes(t)
    ),
    minRating: int(params, 'rating', 0),
    sort: SORTS.some((s) => s.id === sort) ? (sort as SortId) : base.sort,
  };
}

/** Serialize search + filters back to a query string for `router.push`. */
export function toSearchParams(q: SearchQuery, f?: Partial<Filters>): string {
  const p = new URLSearchParams({
    dest: q.dest,
    in: q.checkIn,
    out: q.checkOut,
    adults: String(q.adults),
    children: String(q.children),
    rooms: String(q.rooms),
  });
  if (f) {
    if (f.minPrice != null && f.minPrice > PRICE_FLOOR) p.set('min', String(f.minPrice));
    if (f.maxPrice != null && f.maxPrice < PRICE_CEIL) p.set('max', String(f.maxPrice));
    if (f.amenities?.length) p.set('amen', f.amenities.join(','));
    if (f.propertyTypes?.length) p.set('type', f.propertyTypes.join(','));
    if (f.minRating) p.set('rating', String(f.minRating));
    if (f.sort && f.sort !== 'popular') p.set('sort', f.sort);
  }
  return p.toString();
}

export function countActiveFilters(f: Filters): number {
  return (
    (f.minPrice > PRICE_FLOOR || f.maxPrice < PRICE_CEIL ? 1 : 0) +
    f.amenities.length +
    f.propertyTypes.length +
    (f.minRating > 0 ? 1 : 0)
  );
}

/* ── Filtering & sorting ─────────────────────────────────────────────────── */

export function applyFilters(stays: Stay[], q: SearchQuery, f: Filters): Stay[] {
  const matched = stays.filter((stay) => {
    // A listing has one price. It is the provider's own number, settled directly with them —
    // the platform neither sets it nor collects it, so there is nothing here to break into
    // rate plans and nothing to filter by cancellation policy.
    if (stay.pricePerNight < f.minPrice || stay.pricePerNight > f.maxPrice) return false;

    if (f.minRating > 0 && stay.rating < f.minRating) return false;
    if (f.propertyTypes.length && !f.propertyTypes.includes(stay.propertyType)) return false;
    if (f.amenities.length && !f.amenities.every((a) => stay.amenities.includes(a))) return false;
    return true;
  });

  return sortStays(matched, q, f.sort);
}

export function sortStays(stays: Stay[], _q: SearchQuery, sort: SortId): Stay[] {
  const price = (s: Stay) => s.pricePerNight;
  const list = [...stays];
  switch (sort) {
    case 'priceLow':
      return list.sort((a, b) => price(a) - price(b));
    case 'priceHigh':
      return list.sort((a, b) => price(b) - price(a));
    case 'rating':
      return list.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
    case 'distance':
      return list.sort((a, b) => a.distanceKm - b.distanceKm);
    case 'popular':
    default:
      // Featured first, then a rating × review-volume proxy for popularity.
      return list.sort(
        (a, b) =>
          Number(!!b.featured) - Number(!!a.featured) ||
          b.rating * Math.log10(b.reviews + 10) - a.rating * Math.log10(a.reviews + 10)
      );
  }
}

/** Convenience for screens that just need "everything for this search". */
export function searchStays(q: SearchQuery, f: Filters): Stay[] {
  return applyFilters(STAYS, q, f);
}

export function inr(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}
