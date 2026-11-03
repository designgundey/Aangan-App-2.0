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
 * Screens for travelling: browsing, booking, saved places, trips, planning and the ₹1 pass.
 * Listing pages are not here; they check for themselves, because a host may preview their own.
 */
const TRAVELLER_ONLY = [/^\/explore$/, /^\/category(\/|$)/, /^\/book\//, /^\/saved$/, /^\/trips$/, /^\/plan$/, /^\/pass$/, /^\/confirmed\//, /^\/request-sent\//];

export function isTravellerOnlyPath(pathname: string): boolean {
  return TRAVELLER_ONLY.some((re) => re.test(pathname));
}
