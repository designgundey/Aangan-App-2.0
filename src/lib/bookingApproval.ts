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
 *  - cancel:  the server refused; release the row so it does not hold the dates
 */
export function checkoutFailure(err: unknown): 'fee' | 'request' | 'unknown' | 'released' | 'cancel' {
  if (!(err instanceof ApiError)) return 'cancel';
  if (err.status === 0) return 'unknown';
  if (err.isFeeRequired) return 'fee';
  if (err.isAwaitingHost) return 'request';
  if (err.isConflict) return 'released';
  return 'cancel';
}
