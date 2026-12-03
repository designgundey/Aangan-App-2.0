import type { IconName } from '@/ag';
import type { StringKey } from '@/i18n';
import type { Booking, HostBookingDetails } from '@/state/store';

/**
 * Where a booking stands as the host reads it, the same stages as the website's host booking card
 * (frontend/src/components/provider/dashboard/BookingCard.tsx): -1 cancelled or declined, 0 asked,
 * 1 host said yes, 2 confirmed, 3 completed.
 */
export type Stage = -1 | 0 | 1 | 2 | 3;

export function bookingStage(b: Pick<Booking, 'status' | 'completed'>): Stage {
  if (b.status === 'cancelled' || b.status === 'declined') return -1;
  if (b.completed) return 3;
  if (b.status === 'confirmed') return 2;
  if (b.status === 'accepted') return 1;
  return 0;
}

/** The guest never came (the host said so): a cancelled booking whose reason is `no_show`. */
export function isNoShow(b: Pick<Booking, 'status' | 'host'>): boolean {
  return b.status === 'cancelled' && b.host?.cancelReason === 'no_show';
}

/**
 * The status tag on the card: its words and tone (website BookingStatus). A pending booking waits
 * on the host's answer ("Request sent"), or (awaiting_host false) on the guest's payment.
 */
export function stageStatus(
  s: Stage,
  waitsOnHost = true,
  noShow = false
): { key: StringKey; tone: 'ok' | 'no' | 'pending' } {
  if (noShow) return { key: 'agBkStNoShow', tone: 'no' };
  if (s < 0) return { key: 'agBkStCancelled', tone: 'no' };
  if (s === 3) return { key: 'agBkStDone', tone: 'ok' };
  if (s === 2) return { key: 'agBkStConfirmed', tone: 'ok' };
  if (s === 1) return { key: 'agBkStAccepted', tone: 'ok' };
  return { key: waitsOnHost ? 'agBkStSent' : 'agBkStPayWait', tone: 'pending' };
}

/**
 * The journey under the dates, each step with whether it has happened (website BookingCard):
 * Request sent, You accepted (once past the request, or while the host's yes is due, or when
 * `accepted_at` says it was given), Booking confirmed, a guest's cancel request and the host keeping
 * the booking when there was one, and Completed, always the last step.
 */
export function journeySteps(
  s: Stage,
  waitsOnHost = true,
  host: Pick<HostBookingDetails, 'acceptedAt' | 'cancelRequest' | 'cancelRequestKept'> = {}
): { key: StringKey; done: boolean }[] {
  const request = s >= 0 && !!host.cancelRequest;
  const kept = s >= 2 && !request && !!host.cancelRequestKept;
  const steps: { key: StringKey; done: boolean }[] = [{ key: 'agBkStSent', done: true }];
  if (s >= 1 || !!host.acceptedAt || (s === 0 && waitsOnHost)) steps.push({ key: 'agBkStAccepted', done: s >= 1 });
  steps.push({ key: 'agBkStGuestConf', done: s >= 2 });
  // A request left unanswered past the trip no longer matters: the trip simply completed.
  if ((request && s < 3) || kept) steps.push({ key: 'agBkCxHreq', done: true });
  if (kept) steps.push({ key: 'agBkStKept', done: true });
  steps.push({ key: 'agBkStDone', done: s === 3 });
  return steps;
}

/**
 * Who ended a cancelled booking, as the host reads it: a no-show the host marked, a request the
 * host declined, a booking the host cancelled, the guest or the aangan team. The app's own
 * "declined" status (set before the next sync) reads as declined too, and so does the server's
 * `declined` after it, so the banner survives a sync.
 */
export function cancelledTitle(b: Pick<Booking, 'status' | 'host'>): StringKey | null {
  if (isNoShow(b)) return 'agBkCxNoShowHost';
  if (b.status === 'declined' || b.host?.declined) return 'agBkDeclined';
  switch (b.host?.cancelledBy) {
    case 'host':
      return 'agBkCxYouCancelled';
    case 'guest':
      return 'agBkCxByGuest';
    case 'admin':
      return 'agBkCxByTeam';
    default:
      return null;
  }
}

/** Why a traveller cancels (server GUEST_CANCEL_REASONS, website CancelSheet GUEST_REASONS). */
export const GUEST_REASONS = ['plans_changed', 'found_other', 'price_details', 'host_not_responding', 'weather_road', 'other'] as const;

/** Why a host cancels or declines (server lib/bookingDetails.ts, website CancelSheet HOST_REASONS). */
export const HOST_REASONS = ['fully_booked', 'not_available', 'family_health', 'weather_road', 'other'] as const;

/** Every reason code's words (website cancel.r.*). */
export const REASON_LABEL: Record<string, StringKey> = {
  plans_changed: 'agBkRPlansChanged',
  found_other: 'agBkRFoundOther',
  price_details: 'agBkRPriceDetails',
  host_not_responding: 'agBkRHostNotResponding',
  weather_road: 'agBkRWeatherRoad',
  other: 'agBkROther',
  fully_booked: 'agBkRFullyBooked',
  not_available: 'agBkRNotAvailable',
  family_health: 'agBkRFamilyHealth',
  no_show: 'agBkRNoShow',
  not_confirmed: 'agBkRNotConfirmed',
};

type T = (key: StringKey, params?: Record<string, string | number>) => string;

/** "Reason: My plans changed · the note" (website reasonLine); '' when there is neither. */
export function reasonLine(t: T, reason?: string | null, note?: string | null): string {
  const r = reason ? (REASON_LABEL[reason] ? t(REASON_LABEL[reason]) : reason) : '';
  if (!r && !note) return '';
  return `${t('agBkCxReason')}: ${[r, note].filter(Boolean).join(' · ')}`;
}

/** A booking's pickup time ("09:30") as the reader says it ("9:30 am"), website lib/tripTime niceTime. */
export function niceTime(hhmm: string): string {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm || '');
  if (!m) return hhmm || '';
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'am' : 'pm'}`;
}

/** A ride: pickup time, from → to and days, joined with " · " (website BookingCard `ride`). */
export function rideLine(t: T, host?: Pick<HostBookingDetails, 'pickupTime' | 'pickupPlace' | 'dropPlace' | 'days'>): string {
  if (!host) return '';
  const days = Number(host.days) || 0;
  return [
    host.pickupTime ? t('agBkPickupAt', { time: niceTime(host.pickupTime) }) : null,
    host.pickupPlace || host.dropPlace ? [host.pickupPlace, host.dropPlace].map((x) => x || '…').join(' → ') : null,
    days ? (days === 1 ? t('agBkDay1') : t('agBkNDays', { n: days })) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The icon of each business type, as the website's booking band draws it. */
export const BAND_ICON: Record<string, IconName> = { homestay: 'home', driver: 'car', guide: 'trek', cafe: 'cup', shop: 'bag' };

/** The business type's name (website ob.wz.t_<type>). */
export const TYPE_LABEL: Record<string, StringKey> = {
  homestay: 'agBkTypeHomestay',
  driver: 'agBkTypeDriver',
  guide: 'agBkTypeGuide',
  cafe: 'agBkTypeCafe',
  shop: 'agBkTypeShop',
};

/** The backend type of a booking: its listing type, else the business's role, else a homestay. */
export function bookingType(b: Pick<Booking, 'listingType' | 'type'>, role?: string): string {
  return b.listingType || role || (b.type === 'ride' ? 'driver' : 'homestay');
}
