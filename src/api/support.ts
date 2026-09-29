import type { UserDTO } from './types';

/**
 * Whether the ₹1 aangan pass is active for a user.
 *
 * Deliberately a mirror of `backend/src/lib/support.ts` and `frontend/src/lib/support.ts`, down
 * to the tolerance for bad data — the server is the authority and will answer 402 regardless of
 * what this says. Its job is to keep the app from *offering* an action the server will refuse,
 * and to stop the pass screen selling something already paid for.
 */

/** Paying us once already exempts you: admins, and providers whose ₹1 registration settled. */
export function isExemptFromSupport(user: Pick<UserDTO, 'role' | 'providerPaid'>): boolean {
  if (user.role === 'admin') return true;
  return user.role === 'provider' && user.providerPaid === true;
}

/** Absent or unparseable means "not active" — never throw on a value that came off the wire. */
export function isSupportActive(
  user: Pick<UserDTO, 'supportExpiresAt'>,
  now: Date = new Date()
): boolean {
  if (!user.supportExpiresAt) return false;
  const expiry = Date.parse(user.supportExpiresAt);
  if (Number.isNaN(expiry)) return false;
  return expiry > now.getTime();
}

/** What the app should treat as "has the pass" — exemption counts as having it. */
export function hasPassFor(
  user: Pick<UserDTO, 'role' | 'providerPaid' | 'supportExpiresAt'>,
  now: Date = new Date()
): boolean {
  return isExemptFromSupport(user) || isSupportActive(user, now);
}

/**
 * A paid pass is for life. The server stores it as an expiry like any other, far enough out that
 * it never arrives (`LIFETIME_SUPPORT_EXPIRY` in backend/src/config.ts), so anything from the year
 * 9999 on is read as "for life" rather than shown as a date.
 */
export function isLifetimePass(supportExpiresAt: string | null | undefined): boolean {
  if (!supportExpiresAt) return false;
  const ms = Date.parse(supportExpiresAt);
  return !Number.isNaN(ms) && new Date(ms).getUTCFullYear() >= 9999;
}

/** "9 Nov 2027" — how the pass screen shows a time-limited expiry (a referral reward, say). */
export function formatPassExpiry(supportExpiresAt: string | null | undefined): string | null {
  if (!supportExpiresAt) return null;
  const ms = Date.parse(supportExpiresAt);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
