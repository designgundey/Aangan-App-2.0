import type { BookingForm } from '@/lib/bookingForm';

/**
 * The booking form being filled in, per listing, for this app run: the website's sessionStorage
 * draft (useBookingFlow). Login and the pass leave the booking screen; this is what lets the
 * traveller come back to their message, pickup time, days, guide services, voucher and step,
 * instead of a form rebuilt from the few fields a link can carry.
 */
type Draft = { form: BookingForm; step: number };

const drafts = new Map<string, Draft>();

export function saveBookingDraft(listingId: string, form: BookingForm, step: number): void {
  if (!listingId) return;
  drafts.set(listingId, { form, step });
}

export function getBookingDraft(listingId: string): Draft | null {
  return drafts.get(listingId) ?? null;
}

/** The request went out: the next booking of this listing starts afresh. */
export function clearBookingDraft(listingId: string): void {
  drafts.delete(listingId);
}

/** The query flag on a booking link that came back from login or the pass, so the draft is resumed. */
export const RESUME_PARAM = 'resume';
