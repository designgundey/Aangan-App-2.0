import { useStore } from '@/state/store';

/**
 * Who is using the app right now — the one value the tab bar, the guarded screens and the
 * dashboards are derived from, so every screen agrees. Same shape as the website's
 * (frontend/src/lib/audience.ts).
 *
 * - `side`: travelling or running a business. Only a signed-in host can be on the business side.
 * - `hostType`: what the host runs, from their provider row; null for travellers.
 *
 * The server holds the same line: every request carries the side in X-Aangan-Mode
 * (api/client.ts), and a booking or save from the business side is refused.
 */
export type Side = 'traveller' | 'business';
export type HostType = 'homestay' | 'driver' | 'guide' | 'cafe' | 'shop';
export type Audience = { side: Side; hostType: HostType | null };

const HOST_TYPES: HostType[] = ['homestay', 'driver', 'guide', 'cafe', 'shop'];

export function asHostType(v: unknown): HostType | null {
  return typeof v === 'string' && (HOST_TYPES as string[]).includes(v) ? (v as HostType) : null;
}

export function useAudience(): Audience {
  const { state } = useStore();
  const side: Side = state.mode === 'provider' ? 'business' : 'traveller';
  return { side, hostType: asHostType(state.provider?.role) };
}

/**
 * Screens only for travelling: saved places, trips, the ₹1 pass, the booking steps and the
 * traveller dashboard (website /dashboard?s=tdash). Places to
 * look at (Home, Explore, the categories, a listing, planning) open on the business side too, as on
 * the website since 2026-11-27; there saving asks to switch (src/ag/chrome.tsx askToSwitch).
 */
const TRAVELLER_ONLY = [/^\/book\//, /^\/saved$/, /^\/trips$/, /^\/pass$/, /^\/confirmed\//, /^\/request-sent\//, /^\/traveller-dashboard$/];

export function isTravellerOnlyPath(pathname: string): boolean {
  return TRAVELLER_ONLY.some((re) => re.test(pathname));
}
