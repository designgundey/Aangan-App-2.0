/**
 * Where a notification leads, whether it is tapped in the Activity list or on the phone's
 * notification shade.
 *
 * Booking notices are routed by their kind and the booking they are about. Messages the team
 * sends from the admin panel (kind 'announcement') carry a `link`: one of the screen keys below,
 * or an https address. The website maps the same keys (frontend/src/lib/notificationLink.ts).
 */

export type NotificationTarget =
  | { type: 'route'; path: string }
  | { type: 'url'; url: string }
  | null;

type BookingLite = { id: string; status: string };

export type LinkContext = {
  /** The traveller's own bookings, to open the right page for one. */
  bookings: BookingLite[];
  /** Signed in as a host (has a business), so booking notices that are not theirs are inbox items. */
  isHost: boolean;
  /** Which side the app is on now, so "home" means the host dashboard on the business side. */
  businessSide: boolean;
};

const SCREENS: Record<string, string | ((ctx: LinkContext) => string)> = {
  home: (ctx) => (ctx.businessSide ? '/(provider)/dashboard' : '/(tourist)/home'),
  explore: '/explore',
  feed: '/feed',
  trips: '/trips',
  saved: '/saved',
  pass: '/pass',
  refer: '/refer',
  profile: '/profile',
  host_dashboard: '/(provider)/dashboard',
  host_bookings: '/(provider)/bookings',
  // The membership card on the dashboard, as the website (the old sign-up plan screen is gone).
  host_plan: '/(provider)/dashboard',
};

export function notificationTarget(
  n: { kind?: string | null; refId?: string | null; link?: string | null },
  ctx: LinkContext
): NotificationTarget {
  if (n.link) {
    const screen = SCREENS[n.link];
    if (screen) return { type: 'route', path: typeof screen === 'function' ? screen(ctx) : screen };
    if (/^https:\/\/\S+$/i.test(n.link)) return { type: 'url', url: n.link };
  }

  if (n.kind === 'announcement') return { type: 'route', path: '/notifications' };

  // "Add photos to your listing": straight to that listing's editor (website noteTarget).
  if (n.kind === 'listing_photos') {
    return { type: 'route', path: n.refId ? `/provider/listing-editor?id=${encodeURIComponent(n.refId)}` : '/(provider)/dashboard' };
  }

  // A guest's own bookings open their confirmation (which also shows a cancellation) or their
  // request page; anything else about a booking is the host's inbox.
  if (!n.refId || !n.kind?.startsWith('booking_')) return null;
  const own = ctx.bookings.find((b) => b.id === n.refId);
  if (own) {
    if (own.status === 'pending') return { type: 'route', path: `/request-sent/${own.id}` };
    if (own.status === 'confirmed' || own.status === 'cancelled') return { type: 'route', path: `/confirmed/${own.id}` };
    return { type: 'route', path: '/trips' };
  }
  // The host's inbox opens on that booking (website: /provider/dashboard?s=bookings&b=<id>).
  return { type: 'route', path: ctx.isHost ? `/(provider)/bookings?b=${encodeURIComponent(n.refId)}` : '/trips' };
}
/** A notice about a booking (or a cancel request on one), as the website's isBookingNote. */
export const isBookingNote = (kind?: string | null) => !!kind && (kind.startsWith('booking_') || kind.startsWith('cancel_request'));

export type NoteTone = 'ok' | 'pending' | 'fail';

/**
 * The colour of a notice's dot, by what happened (website lib/notificationLink.ts noteTone): green
 * when a booking is on, orange while someone still has to answer, red when it ended. Else none.
 */
export function noteTone(kind?: string | null): NoteTone | null {
  switch (kind) {
    case 'booking_confirmed':
    case 'booking_accepted':
    case 'cancel_request_kept':
    case 'cancel_request_withdrawn':
      return 'ok';
    case 'booking_request':
    case 'booking_requested':
    case 'booking_reminder':
    case 'cancel_request':
    case 'delivery_request':
      return 'pending';
    case 'booking_cancelled':
    case 'booking_declined':
    case 'booking_withdrawn':
    case 'booking_expired':
    case 'booking_no_show':
      return 'fail';
    default:
      return null;
  }
}
