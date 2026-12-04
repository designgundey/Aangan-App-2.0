/**
 * Names people use for the same stop. Drivers type their routes freely ("New Jalpaiguri →
 * Darjeeling", "NJP Station - Darj", "IXB drop"), so a search for one name has to find the others.
 * NJP station is in Siliguri, so the two are one stop for a cab.
 */
const PLACE_ALIASES: string[][] = [
  ['njp', 'new jalpaiguri', 'siliguri', 'jalpaiguri station'],
  ['bagdogra', 'ixb', 'airport'],
  ['darjeeling', 'darj', 'djl', 'dj'],
  ['ghum', 'ghoom'],
  ['kalimpong', 'kpg'],
  ['gangtok', 'gtk'],
  ['kurseong', 'kurseong town'],
  ['mirik'],
  ['sittong'],
  ['lamahatta'],
];

const normalize = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
/** Whole-word (or whole-phrase) match, so "dj" does not match inside another word. */
const hasWord = (line: string, word: string) => normalize(line).includes(normalize(word));

/** The names a typed place is also known by (itself first). */
export function placeAliases(place: string): string[] {
  const p = normalize(place);
  const group = PLACE_ALIASES.find((names) => names.some((n) => p.includes(normalize(n))));
  return group ? [place, ...group] : [place];
}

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
  if (placeAliases(place).slice(1).some((name) => hasWord(route, name))) return true;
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

/** The driver's route that covers this trip (both ends when both are given), priced ones first. */
export function routeForTrip(fares: RouteFare[], from: string, to: string): RouteFare | null {
  const start = from.trim();
  const end = to.trim();
  if (!start && !end) return null;
  const hits = fares.filter((f) => (!start || routeCoversPlace(f.route, start)) && (!end || routeCoversPlace(f.route, end)));
  return hits.find((f) => f.price > 0) || hits[0] || null;
}

/**
 * Covers the trip, has listed no routes at all, or clearly does not cover it. Drivers with no
 * routes used to be hidden from trip search (5 of 8 live drivers, audit 2026-11-08); they are now
 * listed after the ones who cover it, under "May also do this trip".
 */
export type TripMatch = 'covers' | 'unlisted' | 'no';
export function tripMatch(fares: RouteFare[], from: string, to: string): TripMatch {
  if (!from.trim() && !to.trim()) return 'covers';
  const real = fares.filter((f) => !isGenericRoute(f.route));
  if (real.length && routesCoverTrip(real, from, to)) return 'covers';
  return real.length === 0 ? 'unlisted' : 'no';
}

/**
 * The route the sign-up flow writes for every new driver ("Full day hire", in the language they
 * signed up in). It names no place: a driver with only this route has listed no routes, rather
 * than routes that miss the trip. Same list on the website and the server (lib/driverMatch.ts).
 */
const GENERIC_ROUTES = ['Full day hire', 'पूरे दिन की बुकिंग', 'সারাদিনের ভাড়া', 'पूरा दिनको भाडा'].map((r) => r.toLowerCase());
export const isGenericRoute = (route: string) => GENERIC_ROUTES.includes(route.trim().toLowerCase());
