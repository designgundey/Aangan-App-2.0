import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Where the traveller last looked for a ride (the website's frontend/src/lib/lastRidePoint.ts): their
 * position when they turned on My location on the drivers list, or the pickup place of their last
 * ride search. Home's Car & Driver section asks for the drivers nearest it (GET /listings
 * near_lat/near_lng, backend lib/driverMatch.ts).
 *
 * Kept on this device only, rounded to about a kilometre, and forgotten after a week.
 */
const KEY = 'aangan-ride-point';
export const RIDE_POINT_TTL_MS = 7 * 86_400_000;

type Point = { lat: number; lng: number };
type Stored = Point & { at: number };

/** What is stored for a point: rounded to two places (about a kilometre), with when. Null for no point. */
export function ridePointRecord(p: Point | null | undefined, now = Date.now()): Stored | null {
  if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return null;
  return { lat: Number(p.lat.toFixed(2)), lng: Number(p.lng.toFixed(2)), at: now };
}

/** The point a stored record holds, or null when it is missing, malformed or over a week old. */
export function readRidePoint(raw: string | null, now = Date.now()): Point | null {
  try {
    const v = JSON.parse(raw || 'null');
    if (!v || !Number.isFinite(v.lat) || !Number.isFinite(v.lng) || !(now - Number(v.at) < RIDE_POINT_TTL_MS)) return null;
    return { lat: v.lat, lng: v.lng };
  } catch {
    return null;
  }
}

let cached: Point | null | undefined;

export function rememberRidePoint(p: Point | null | undefined): void {
  const rec = ridePointRecord(p);
  if (!rec) return;
  cached = { lat: rec.lat, lng: rec.lng };
  AsyncStorage.setItem(KEY, JSON.stringify(rec)).catch(() => {});
}

export async function lastRidePoint(): Promise<Point | null> {
  if (cached !== undefined) return cached;
  try {
    cached = readRidePoint(await AsyncStorage.getItem(KEY));
  } catch {
    cached = null;
  }
  return cached;
}
