import type { MyBookingDTO } from '@/api/types';
import type { StringKey } from '@/i18n';

/**
 * My trip's rules, the same as the website's (frontend/src/components/TripStats.tsx and
 * TripCard.tsx) and the server's (lib/travellerDashboard.ts isCompleted).
 */
export type TripFilter = 'all' | 'upcoming' | 'waiting' | 'completed' | 'cancelled';

const startOfToday = () => new Date(new Date().setHours(0, 0, 0, 0));

/** A confirmed booking is completed once its last day (check-out, else check-in) has gone by, or when it has no date. */
export function isCompleted(b: Pick<MyBookingDTO, 'status' | 'check_in' | 'check_out'>, now = startOfToday()): boolean {
  if (b.status !== 'confirmed') return false;
  const end = b.check_out || b.check_in;
  return !end || new Date(end) < now;
}

/** The four tiles: booked and ahead, waiting for the host or for you, finished, and cancelled or declined. */
export function tileBuckets<T extends Pick<MyBookingDTO, 'status' | 'check_in' | 'check_out'>>(bookings: T[], now = startOfToday()): Record<TripFilter, T[]> {
  const completed = bookings.filter((b) => isCompleted(b, now));
  const cancelled = bookings.filter((b) => b.status === 'cancelled');
  const ahead = bookings.filter((b) => b.status !== 'cancelled' && !isCompleted(b, now));
  return {
    all: bookings,
    upcoming: ahead.filter((b) => b.status === 'confirmed'),
    waiting: ahead.filter((b) => b.status !== 'confirmed'),
    completed,
    cancelled,
  };
}

/** Under 24 hours before the trip starts (server isLateCancel), India time. */
export function isLate(b: Pick<MyBookingDTO, 'check_in' | 'pickup_time'>, now = new Date()): boolean {
  if (!b.check_in) return false;
  const time = b.pickup_time && /^\d{2}:\d{2}$/.test(b.pickup_time) ? b.pickup_time : '00:00';
  const start = Date.parse(`${b.check_in.slice(0, 10)}T${time}:00+05:30`);
  return !Number.isNaN(start) && start - now.getTime() < 86_400_000;
}

/** The server says when a trip is finished (India dates); older answers fall back to the date. */
export function isPast(b: Pick<MyBookingDTO, 'completed' | 'check_in'>, now = startOfToday()): boolean {
  return b.completed ?? Boolean(b.check_in && new Date(b.check_in) < now);
}

/**
 * The journey, each step with whether it has happened: Request sent, Host accepted (only when the
 * host had to say yes), Booking confirmed, a cancel request and the host keeping the booking when
 * there was one, and Completed, always the last step.
 */
export function guestJourney(b: MyBookingDTO, past: boolean): { key: StringKey; done: boolean }[] {
  const confirmed = b.status === 'confirmed';
  const kept = !b.cancel_request && !!b.cancel_request_kept && confirmed;
  const steps: { key: StringKey; done: boolean }[] = [{ key: 'mtJSent', done: true }];
  if (b.status === 'accepted' || b.accepted_at || b.awaiting_host) steps.push({ key: 'mtJAcc', done: b.status === 'accepted' || confirmed });
  steps.push({ key: 'mtJBooked', done: confirmed });
  // A request left unanswered past the trip no longer matters: the trip simply completed.
  if ((b.cancel_request && !past) || kept) steps.push({ key: 'mtJCxReq', done: true });
  if (kept) steps.push({ key: 'mtJKept', done: true });
  steps.push({ key: 'mtCompleted', done: confirmed && past });
  return steps;
}

/** Who ended a cancelled booking, as the traveller reads it. */
export function guestCancelledTitle(b: MyBookingDTO): StringKey | null {
  if (b.status === 'cancelled' && b.cancel_reason === 'no_show') return 'mtCxNoShowYou';
  if (b.declined) return 'mtCxDeclined';
  if (b.cancelled_by === 'host') return 'mtCxByHost';
  if (b.cancelled_by === 'admin') return 'mtCxByTeam';
  if (b.cancelled_by === 'guest') return 'mtCxByYou';
  return null;
}

/** The status tag on the card (website TripCard StatusPill). */
export function guestStatus(b: MyBookingDTO, past: boolean): { key: StringKey; tone: 'ok' | 'no' | 'info' | 'pending' } {
  if (b.status === 'cancelled' && b.cancel_reason === 'no_show') return { key: 'mtNoShow', tone: 'no' };
  if (b.awaiting_host) return { key: 'mtStAwaiting', tone: 'pending' };
  if (b.status === 'confirmed' && past) return { key: 'mtCompleted', tone: 'ok' };
  if (b.status === 'confirmed') return { key: 'mtStConfirmed', tone: 'ok' };
  if (b.status === 'accepted') return { key: 'mtStAccepted', tone: 'info' };
  if (b.status === 'cancelled') return { key: 'mtStCancelled', tone: 'no' };
  return { key: 'mtStPending', tone: 'pending' };
}

/**
 * How the traveller cancels, by status (website TripCard cancelMode): a confirmed booking can only
 * be asked to cancel (POST /bookings/:id/cancel-request, the host accepts or keeps it); an accepted
 * one not yet confirmed is cancelled at once; a request the host has not said yes to is withdrawn.
 * Both direct kinds go to PATCH /bookings/:id/cancel with the reason.
 */
export type GuestCancelMode = 'guest_request' | 'guest_cancel' | 'guest_withdraw';
export function guestCancelMode(status: string): GuestCancelMode {
  if (status === 'confirmed') return 'guest_request';
  if (status === 'accepted') return 'guest_cancel';
  return 'guest_withdraw';
}

/** The cancel button shows on a live booking still ahead with no cancel request out (website canCancel). */
export function canGuestCancel(b: { status: string; cancelRequested?: boolean }, past: boolean): boolean {
  return b.status !== 'cancelled' && b.status !== 'declined' && !past && !b.cancelRequested;
}
