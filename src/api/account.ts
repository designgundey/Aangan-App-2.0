/**
 * Account calls added with the website's Account parity work (membership card, ending the pass).
 * Kept apart from endpoints.ts so parallel work on that file does not collide.
 */
import { api } from './client';

/** GET /api/payments/membership: the pass holder's card (backend routes/payments.ts). */
export type MembershipDTO = {
  active: boolean;
  expires_at: string | null;
  /** When the first pass payment settled. */
  since: string | null;
  /** The last pass payment, in paise. */
  paid: number | null;
  member_id: string;
};

export function getMembership() {
  return api.get<MembershipDTO>('/api/payments/membership', { auth: true });
}

/** Ends the traveller's pass now. No refund; buying again later costs the yearly price. */
export function endMembership() {
  return api.post<{ ok: boolean; supportExpiresAt: string | null }>('/api/payments/membership/end', undefined, { auth: true });
}
