/**
 * Search, filtering and fare maths for the stays funnel.
 *
 * The search itself lives in the URL rather than in React state, so a results
 * page can be linked, bookmarked, refreshed and shared — the difference
 * between an app that happens to render in a browser and an actual website.
 */

import { AMENITIES, STAYS, type AmenityId, type PropertyType, type RoomRate, type Stay } from './content';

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
  /** Only rates that can still be cancelled for free. */
  freeCancel: boolean;
  /** Only rates that confirm without waiting on the host. */
  instantOnly: boolean;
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
    freeCancel: false,
    instantOnly: false,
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
    freeCancel: one(params, 'cancel') === '1',
    instantOnly: one(params, 'instant') === '1',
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
    if (f.freeCancel) p.set('cancel', '1');
    if (f.instantOnly) p.set('instant', '1');
    if (f.sort && f.sort !== 'popular') p.set('sort', f.sort);
  }
  return p.toString();
}

export function countActiveFilters(f: Filters): number {
  return (
    (f.minPrice > PRICE_FLOOR || f.maxPrice < PRICE_CEIL ? 1 : 0) +
    f.amenities.length +
    f.propertyTypes.length +
    (f.minRating > 0 ? 1 : 0) +
    (f.freeCancel ? 1 : 0) +
    (f.instantOnly ? 1 : 0)
  );
}

/* ── Rates ───────────────────────────────────────────────────────────────── */

/** Rates that can actually hold the party in the requested number of rooms. */
export function ratesFor(stay: Stay, q: SearchQuery): RoomRate[] {
  const perRoom = Math.ceil((q.adults + q.children) / Math.max(1, q.rooms));
  return stay.rates.filter((r) => r.maxGuests >= perRoom && r.left >= q.rooms);
}

/** Does this rate satisfy the rate-level filters (price, cancellation, instant)? */
export function rateMatches(rate: RoomRate, f: Filters): boolean {
  return (
    rate.pricePerNight >= f.minPrice &&
    rate.pricePerNight <= f.maxPrice &&
    (!f.freeCancel || rate.freeCancelHours > 0) &&
    (!f.instantOnly || rate.instant)
  );
}

/**
 * The advertised "from" price — cheapest rate that fits the search. When
 * filters are supplied the lead rate must also satisfy them, so a result never
 * advertises a price you couldn't book under the filters you just applied.
 */
export function leadRate(stay: Stay, q: SearchQuery, f?: Filters): RoomRate | undefined {
  const usable = ratesFor(stay, q);
  const pool = usable.length ? usable : stay.rates;
  const eligible = f ? pool.filter((r) => rateMatches(r, f)) : pool;
  const chosen = eligible.length ? eligible : pool;
  return [...chosen].sort((a, b) => a.pricePerNight - b.pricePerNight)[0];
}

export function findRate(stay: Stay, rateId?: string): RoomRate | undefined {
  return stay.rates.find((r) => r.id === rateId);
}

/* ── Filtering & sorting ─────────────────────────────────────────────────── */

export function applyFilters(stays: Stay[], q: SearchQuery, f: Filters): Stay[] {
  const matched = stays.filter((stay) => {
    const rates = ratesFor(stay, q);
    if (rates.length === 0) return false;

    // Price, free cancellation and instant-confirm are properties of a rate,
    // not of the property, so a stay survives if any bookable rate qualifies.
    if (!rates.some((r) => rateMatches(r, f))) return false;

    if (f.minRating > 0 && stay.rating < f.minRating) return false;
    if (f.propertyTypes.length && !f.propertyTypes.includes(stay.propertyType)) return false;
    if (f.amenities.length && !f.amenities.every((a) => stay.amenities.includes(a))) return false;
    return true;
  });

  return sortStays(matched, q, f.sort, f);
}

export function sortStays(stays: Stay[], q: SearchQuery, sort: SortId, f?: Filters): Stay[] {
  // Sort on the price the card actually shows, so "price low to high" agrees
  // with the numbers on screen.
  const price = (s: Stay) => leadRate(s, q, f)?.pricePerNight ?? s.pricePerNight;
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

/* ── Fares ───────────────────────────────────────────────────────────────── */

/**
 * GST on hotel tariffs is slabbed by room rate. These are the real slabs, which
 * is why the tax line moves when you switch between a dorm and a suite.
 */
export function gstRate(pricePerNight: number): number {
  if (pricePerNight <= 1000) return 0;
  if (pricePerNight <= 7500) return 0.12;
  return 0.18;
}

/** Flat platform fee per booking, waived for pass holders. */
export const SERVICE_FEE = 99;

export type Fare = {
  nights: number;
  rooms: number;
  pricePerNight: number;
  /** rate × nights × rooms */
  base: number;
  taxes: number;
  taxPct: number;
  serviceFee: number;
  /**
   * The member cut off the room total only. This is the line an itemised
   * summary shows, because the waived service fee already appears on its own
   * row — counting it twice would stop the lines adding up to the total.
   */
  roomDiscount: number;
  /** Total saving from the pass, for "you saved ₹X" messaging. */
  discount: number;
  total: number;
  /** Amount taken now; the rest is settled at the property. */
  payNow: number;
  payAtStay: number;
};

/** Pass holders get the service fee waived and 5% off the room total. */
export const PASS_DISCOUNT_PCT = 0.05;

export function quote({
  rate,
  nights,
  rooms,
  hasPass,
  payMode = 'atStay',
}: {
  rate: RoomRate;
  nights: number;
  rooms: number;
  hasPass: boolean;
  payMode?: 'now' | 'atStay';
}): Fare {
  const base = rate.pricePerNight * nights * rooms;
  const memberOff = hasPass ? Math.round(base * PASS_DISCOUNT_PCT) : 0;
  const netRoom = base - memberOff;

  const taxPct = gstRate(rate.pricePerNight);
  const taxes = Math.round(netRoom * taxPct);
  const serviceFee = hasPass ? 0 : SERVICE_FEE;
  const discount = memberOff + (hasPass ? SERVICE_FEE : 0);

  const total = netRoom + taxes + serviceFee;
  // Pay-at-stay still collects the fee and taxes up front, the way an OTA does.
  const payNow = payMode === 'now' ? total : taxes + serviceFee;

  return {
    nights,
    rooms,
    pricePerNight: rate.pricePerNight,
    base,
    taxes,
    taxPct,
    serviceFee,
    roomDiscount: memberOff,
    discount,
    total,
    payNow,
    payAtStay: total - payNow,
  };
}

/* ── Cancellation ────────────────────────────────────────────────────────── */

export type RefundQuote = {
  refundable: boolean;
  /** Amount returned if cancelled right now. */
  refund: number;
  /** Amount kept by the property. */
  penalty: number;
  reason: string;
};

/**
 * Free until `freeCancelHours` before check-in, then one night is retained,
 * then nothing after check-in. Non-refundable rates only ever return the
 * taxes and the service fee.
 */
export function refundFor({
  fare,
  freeCancelHours,
  checkIn,
  now = Date.now(),
}: {
  fare: Pick<Fare, 'total' | 'taxes' | 'serviceFee' | 'pricePerNight' | 'rooms'>;
  freeCancelHours: number;
  checkIn: string;
  now?: number;
}): RefundQuote {
  const hoursToCheckIn = (fromISODate(checkIn).getTime() - now) / 3_600_000;

  if (freeCancelHours === 0) {
    const refund = fare.taxes + fare.serviceFee;
    return {
      refundable: false,
      refund,
      penalty: fare.total - refund,
      reason: 'Non-refundable rate — taxes and fees are returned.',
    };
  }
  if (hoursToCheckIn >= freeCancelHours) {
    return {
      refundable: true,
      refund: fare.total,
      penalty: 0,
      reason: `Free cancellation until ${freeCancelHours} hours before check-in.`,
    };
  }
  if (hoursToCheckIn > 0) {
    const penalty = Math.min(fare.total, fare.pricePerNight * fare.rooms);
    return {
      refundable: true,
      refund: fare.total - penalty,
      penalty,
      reason: 'Inside the free-cancellation window — one night is retained.',
    };
  }
  return {
    refundable: false,
    refund: 0,
    penalty: fare.total,
    reason: 'Check-in has passed — this booking is no longer refundable.',
  };
}

/** Human-readable policy line for a rate. */
export function cancellationLabel(rate: RoomRate): string {
  return rate.freeCancelHours === 0
    ? 'Non-refundable'
    : `Free cancellation until ${rate.freeCancelHours}h before check-in`;
}

/** Convenience for screens that just need "everything for this search". */
export function searchStays(q: SearchQuery, f: Filters): Stay[] {
  return applyFilters(STAYS, q, f);
}

export function inr(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}
