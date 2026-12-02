import type { IconName } from '@/ag';
import type { StringKey } from '@/i18n';
import type { Booking } from '@/state/store';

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

/** The status tag on the card: its words and tone. */
export function stageStatus(s: Stage, waitsOnHost = true): { key: StringKey; tone: 'ok' | 'no' | 'pending' } {
  if (s < 0) return { key: 'agBkStCancelled', tone: 'no' };
  if (s === 3) return { key: 'agBkStDone', tone: 'ok' };
  if (s === 2) return { key: 'agBkStConfirmed', tone: 'ok' };
  if (s === 1) return { key: 'agBkStAccepted', tone: 'ok' };
  // A pending booking waits on the host's answer, or (awaiting_host false) on the guest's payment.
  return { key: waitsOnHost ? 'agBkStSent' : 'agBkStPayWait', tone: 'pending' };
}

/**
 * The journey under the dates: each step with whether it has happened. "You accepted" shows while
 * the host's yes is (or was just) the step in play; the inbox does not say whether an older
 * confirmed booking ever needed it, so it is left out there.
 */
export function journeySteps(s: Stage, waitsOnHost = true): { key: StringKey; done: boolean }[] {
  const steps: { key: StringKey; done: boolean }[] = [{ key: 'agBkStSent', done: true }];
  if (s === 1 || (s === 0 && waitsOnHost)) steps.push({ key: 'agBkStAccepted', done: s >= 1 });
  steps.push({ key: 'agBkStGuestConf', done: s >= 2 });
  steps.push({ key: 'agBkStDone', done: s === 3 });
  return steps;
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
