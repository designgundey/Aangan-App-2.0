/**
 * When a host can renew their yearly plan.
 *
 * Mirrors the server (HOST_RENEWAL_WINDOW_DAYS in the backend's config): renewal opens 30 days
 * before the year ends and stays open after it lapses. Earlier than that the server answers 409,
 * so the button is not offered at all rather than shown and then refused. It exists to stop a
 * second year being paid by accident: a double tap, or a first payment still settling.
 */
export const RENEWAL_WINDOW_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export type RenewalState = 'closed' | 'open' | 'lapsed';

export function renewalState(
  provider: { planActive?: boolean; planLive?: boolean; planExpiresAt?: string | null },
  now: number = Date.now()
): RenewalState {
  // Not registered yet: there is no year to renew. (Registration is its own screen.)
  if (!provider.planActive) return 'closed';
  if (provider.planLive === false) return 'lapsed';
  const ends = provider.planExpiresAt ? Date.parse(provider.planExpiresAt) : NaN;
  if (Number.isNaN(ends)) return 'closed';
  if (ends <= now) return 'lapsed';
  return ends - now <= RENEWAL_WINDOW_DAYS * DAY_MS ? 'open' : 'closed';
}
