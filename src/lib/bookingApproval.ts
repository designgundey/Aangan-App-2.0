import { ApiError } from '@/api/client';
import type { BookingDTO } from '@/api/types';

/**
 * Board: "Book > Waiting for approval > Call/WhatsApp". A driver, homestay or guide run by a real
 * host starts as a request; the guest confirms it (pass or ₹1) only after the host accepts. The
 * server says which bookings wait (`awaiting_host` on POST /bookings) and refuses an early
 * checkout with 409 `awaiting_host`. Same rule as the website (useBookingFlow.ts).
 */

/** Right after POST /bookings: confirm now, or keep it as a request for the host? */
export function nextStepAfterCreate(dto: Pick<BookingDTO, 'awaiting_host'>, instant: boolean | undefined): 'checkout' | 'request' {
  if (dto.awaiting_host === true) return 'request';
  return instant ? 'checkout' : 'request';
}

/**
 * When checkout fails: what to do with the booking the server created.
 *  - fee:     no pass, offer the ₹1 fee or the pass (keep it)
 *  - request: the host has not accepted yet (keep it as a request, never cancel)
 *  - unknown: no answer reached us, the server may have confirmed it (reconcile, keep it)
 *  - released:the server refused and already released it (409)
 *  - fail:    any other refusal; show it and keep the booking. Like the website (useBookingFlow),
 *             the app never cancels a booking because checkout failed.
 */
export function checkoutFailure(err: unknown): 'fee' | 'request' | 'unknown' | 'released' | 'fail' {
  if (!(err instanceof ApiError)) return 'fail';
  if (err.status === 0) return 'unknown';
  if (err.isFeeRequired) return 'fee';
  if (err.isAwaitingHost) return 'request';
  if (err.isConflict) return 'released';
  return 'fail';
}

/**
 * Right after POST /bookings, as the website's useBookingFlow doBook:
 *  - fee:      no pass, so the request is saved, not sent (`fee_due`): open the fee sheet (₹1 or
 *              the pass), which sends it. Nothing reaches the host before that.
 *  - request:  sent, and the host must accept it (homestays, drivers and guides with a host).
 *  - checkout: sent, and no host has to accept it (a team-run listing): confirm it now.
 */
export function stepAfterCreate(res: { fee_due?: boolean; booking: Pick<BookingDTO, 'awaiting_host'> }): 'fee' | 'request' | 'checkout' {
  if (res.fee_due === true) return 'fee';
  return res.booking.awaiting_host === true ? 'request' : 'checkout';
}

/** After the fee sheet sent it (POST /bookings/:id/send), as the website's afterSent. */
export function stepAfterSend(sent: Pick<BookingDTO, 'awaiting_host'>): 'request' | 'checkout' {
  return sent.awaiting_host === true ? 'request' : 'checkout';
}
