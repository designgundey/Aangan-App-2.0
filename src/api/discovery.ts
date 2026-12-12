import { sampleListings } from '@/data/sampleListings';

import { api, isApiEnabled } from './client';
import { getAppStatus, type AppStatus, type RideQuery, type SearchInterpretation } from './endpoints';
import type { ListingDTO } from './types';

/**
 * Discovery calls the website's Home and category pages make (frontend/src/pages/Discover.tsx,
 * Category.tsx, components/RouteEstimator.tsx, components/spots/SuggestPlace.tsx). Kept apart from
 * endpoints.ts so the screens that browse own their calls.
 */

/* ---------- listings, a page at a time ---------- */

/** One question to GET /api/listings, as the website's category page asks it. */
export type ListingsQuery = {
  type?: string;
  q?: string;
  limit?: number;
  offset?: number;
  /** Drivers free that day (YYYY-MM-DD): not switched off, no accepted or confirmed booking on it. */
  available_on?: string;
  /** Drivers: the trip, the place filter and the traveller's position (server lib/driverMatch.ts). */
  ride?: RideQuery;
};

export type ListingsPage = {
  items: ListingDTO[];
  /** Where the next page starts, or null at the end. */
  next_offset: number | null;
  total: number | null;
  search: (SearchInterpretation & { fallback?: boolean }) | null;
};

/** The query string for a listings question (drivers only carry the ride and the day). */
export function listingsQueryString(p: ListingsQuery): string {
  const qs = new URLSearchParams();
  if (p.q?.trim()) qs.set('q', p.q.trim());
  if (p.type) qs.set('type', p.type);
  if (p.limit) qs.set('limit', String(p.limit));
  if (p.offset) qs.set('offset', String(p.offset));
  if (p.type === 'driver') {
    if (p.available_on) qs.set('available_on', p.available_on);
    const ride = p.ride;
    if (ride?.from?.trim()) qs.set('from', ride.from.trim());
    if (ride?.to?.trim()) qs.set('to', ride.to.trim());
    if (ride?.place?.trim()) qs.set('place', ride.place.trim());
    if (ride?.near) {
      qs.set('near_lat', ride.near.lat.toFixed(2));
      qs.set('near_lng', ride.near.lng.toFixed(2));
      if (ride.within) qs.set('within', String(ride.within));
    }
  }
  return qs.toString();
}

export async function listingsPage(p: ListingsQuery, signal?: AbortSignal): Promise<ListingsPage> {
  // No server configured: search the bundled sample listings (src/data/sampleListings.ts).
  if (!isApiEnabled()) {
    const all = sampleListings({ type: p.type, q: p.q });
    const from = p.offset ?? 0;
    const items = p.limit ? all.slice(from, from + p.limit) : all.slice(from);
    const next = from + items.length;
    return { items, next_offset: next < all.length ? next : null, total: all.length, search: null };
  }
  const qs = listingsQueryString(p);
  const res = await api.get<{ items?: ListingDTO[]; next_offset?: number | null; total?: number; search?: ListingsPage['search'] }>(
    `/api/listings${qs ? `?${qs}` : ''}`,
    { signal },
  );
  return {
    items: res.items ?? [],
    next_offset: typeof res.next_offset === 'number' ? res.next_offset : null,
    total: typeof res.total === 'number' ? res.total : null,
    search: res.search ?? null,
  };
}

/* ---------- switches the team can pause ---------- */

let statusCache: Promise<AppStatus> | null = null;
/** GET /api/app/status once per launch (home delivery paused or not: TEMPORARY(legal-pause)). */
export function appStatusOnce(): Promise<AppStatus> {
  statusCache ??= getAppStatus().catch((err) => {
    statusCache = null;
    throw err;
  });
  return statusCache;
}

/* ---------- the taxi fare guide ---------- */

/** GET /api/routes/estimate (backend routes/routeEstimator.ts). */
export type RouteDetail = {
  distanceKm: number;
  durationHours: number;
  minFare: number;
  maxFare: number;
  hatchbackFare: number;
  suvFare: number;
  routeNote: string;
  /** Null for a trip the server worked out from the map rather than the checked table. */
  terrainDifficulty: 'Easy Plain' | 'Moderate Hill' | 'Winding Mountain' | 'Steep Ascent' | null;
  /** table: a checked route; road: OSRM road distance + fare curve; approx: straight line × hill factor. */
  source?: 'table' | 'road' | 'approx';
  /** Drivers who run this trip or work near its pickup. */
  driverCount?: number;
  /** Drivers' own per-trip prices for this route (server-matched), or null when none list it. */
  driverFares?: { min: number; max: number; count: number } | null;
};

export type RoutePoint = { name: string; lat: number; lng: number };

/** The two ends by name (a hub's full name, or a place's) and where they are, as the website sends them. */
export function routeEstimateQuery(from: RoutePoint, to: RoutePoint): string {
  return new URLSearchParams({
    from: from.name,
    to: to.name,
    fromLat: String(from.lat),
    fromLng: String(from.lng),
    toLat: String(to.lat),
    toLng: String(to.lng),
  }).toString();
}

export function routeEstimateAt(from: RoutePoint, to: RoutePoint, signal?: AbortSignal) {
  return api.get<RouteDetail>(`/api/routes/estimate?${routeEstimateQuery(from, to)}`, { signal });
}

/* ---------- Suggest a place ---------- */

export type Suggestion = {
  id: string;
  name: string;
  place: string;
  details: string;
  entry_price: number | null;
  photos: string[];
  status: 'pending' | 'approved' | 'rejected';
  review_note: string | null;
  created_at: string;
  /** The spot it became, and whether the team has published it yet. */
  listing_id?: string | null;
  live?: boolean;
};

/** GET /api/spots/suggestions/mine: the places this person suggested, newest first. */
export async function mySuggestions(signal?: AbortSignal): Promise<Suggestion[]> {
  const res = await api.get<{ suggestions?: Suggestion[] }>('/api/spots/suggestions/mine', { auth: true, signal });
  return Array.isArray(res.suggestions) ? res.suggestions : [];
}

/** POST /api/spots/suggestions: sent to the aangan team, who review it in the admin console. */
export async function suggestPlace(input: {
  name: string; place: string; area: string; details: string; entry_price: number | null; photos: string[];
}): Promise<Suggestion> {
  const res = await api.post<{ suggestion: Suggestion }>('/api/spots/suggestions', input, { auth: true });
  return res.suggestion;
}
