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
  host_plan: '/provider/plan',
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
