/**
 * Driver routes and trip search, the same rules as the website's frontend/src/lib/routeFares.ts.
 *
 * A route is a line such as "Bagdogra Airport (IXB) ↔ Darjeeling", stored in a driver listing's
 * `extras.routes` either as a plain string or as { route, price, unit }.
 */
export type RouteFare = { route: string; price: number; unit: 'trip' | 'day' };

export function normalizeRoutes(raw: unknown): RouteFare[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry): RouteFare[] => {
    if (typeof entry === 'string') {
      const route = entry.trim();
      return route ? [{ route, price: 0, unit: 'trip' }] : [];
    }
    if (entry && typeof entry === 'object') {
      const e = entry as Record<string, unknown>;
      const route = typeof e.route === 'string' ? e.route.trim() : '';
      if (!route) return [];
      const price = Number(e.price);
      return [{ route, price: Number.isFinite(price) && price > 0 ? price : 0, unit: e.unit === 'day' ? 'day' : 'trip' }];
    }
    return [];
  });
}

function placeTokens(place: string): string[] {
  return place.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
}

function routeCoversPlace(route: string, place: string): boolean {
  const line = route.toLowerCase();
  if (line.includes(place.trim().toLowerCase())) return true;
  const tokens = placeTokens(place);
  return tokens.length > 0 && tokens.every((token) => line.includes(token));
}

/**
 * Both ends have to sit on the same route line, in either direction; one end on its own matches
 * any route touching it.
 */
export function routesCoverTrip(fares: RouteFare[], from: string, to: string): boolean {
  const start = from.trim();
  const end = to.trim();
  if (!start && !end) return true;
  return fares.some((f) => (!start || routeCoversPlace(f.route, start)) && (!end || routeCoversPlace(f.route, end)));
}

/**
 * Covers the trip, has listed no routes at all, or clearly does not cover it. Drivers with no
 * routes used to be hidden from trip search (5 of 8 live drivers, audit 2026-11-08); they are now
 * listed after the ones who cover it, under "May also do this trip".
 */
export type TripMatch = 'covers' | 'unlisted' | 'no';
export function tripMatch(fares: RouteFare[], from: string, to: string): TripMatch {
  if (routesCoverTrip(fares, from, to)) return 'covers';
  return fares.length === 0 ? 'unlisted' : 'no';
}
