/**
 * Where a notification leads, whether it is tapped in the Activity list or on the phone's
 * notification shade.
 *
 * Booking notices are routed by their kind and the booking they are about. Messages the team
 * sends from the admin panel (kind 'announcement') carry a `link`: one of the screen keys below,
 * or an https address. The website maps the same keys (frontend/src/lib/notificationLink.ts).
 */
import { WEB_BASE } from './legal';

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
  // The website has no invite page: refer opens Account (website /dashboard), as there.
  refer: '/profile',
  profile: '/profile',
  host_dashboard: '/(provider)/dashboard',
  host_bookings: '/(provider)/bookings',
  // The membership card on the dashboard, as the website (the old sign-up plan screen is gone).
  host_plan: '/(provider)/dashboard',
};

/** The website's host-page types (frontend/src/App.tsx: /<type>/:slug). */
const HOST_PAGE_TYPES = ['driver', 'homestay', 'cafe', 'shop', 'guide'];

/** The website's category pages (/homestays, /drivers…) and the app's /category/<type>. */
const CATEGORY_PAGES: Record<string, string> = {
  spots: 'spot', homestays: 'homestay', drivers: 'driver', guides: 'guide', shops: 'shop', cafes: 'cafe', events: 'event',
  biodiversity: 'biodiversity',
};

/** The website's policy pages, drawn in the app by app/policy/[doc].tsx. */
const POLICY_PAGES = ['terms', 'privacy', 'refunds', 'delete-account'];

/** Plain pages that have the same path in the app as on the website. */
const SAME_PATH = ['/explore', '/feed', '/saved', '/notifications', '/theme', '/faq', '/about', '/responsible', '/contact', '/donate', '/plan'];

const hostOf = (base: string) => base.replace(/^https?:\/\//i, '').replace(/[/:].*$/, '').toLowerCase();
const OWN_HOST = hostOf(WEB_BASE).replace(/^www\./, '');

/**
 * The app screen for a page of the app's own website (aanganerp.in/<path>), or null when the app
 * has no such screen. The website opens its own links in the same tab (webLinkTarget); the app
 * opens them as its own screens.
 */
export function appPathForWebUrl(url: string, ctx: LinkContext): string | null {
  const m = /^https:\/\/([^/?#]+)(\/[^?#]*)?(\?[^#]*)?(#.*)?$/i.exec(url.trim());
  if (!m || m[1].toLowerCase().replace(/^www\./, '') !== OWN_HOST) return null;
  const path = (m[2] || '/').replace(/\/+$/, '') || '/';
  const search = m[3] || '';
  const params = new URLSearchParams(search.slice(1));
  const seg = path.split('/').filter(Boolean).map((p) => {
    try { return decodeURIComponent(p); } catch { return p; }
  });
  const enc = encodeURIComponent;

  if (path === '/') return ctx.businessSide ? '/(provider)/dashboard' : '/(tourist)/home';
  if (SAME_PATH.includes(path)) return `${path}${search}`;
  if (path === '/my-trips') return '/trips';
  if (path === '/support') return '/pass';
  if (path === '/policies') return '/legal';
  if (path === '/profile/edit') return '/edit-profile';
  if (path === '/my-listings') return '/provider/listings';
  if (path === '/provider/onboard' || path === '/providers') return '/provider/join';
  if (path === '/provider/profile' || path === '/provider/website') return path;
  if (path === '/login') return `/(onboarding)/login${search}`;
  if (path === '/search') return `/category/all${search}`;
  if (path === '/dashboard') {
    const s = params.get('s');
    return s === 'language' ? '/language' : s === 'tdash' ? '/traveller-dashboard' : '/profile';
  }
  if (path === '/provider/dashboard') {
    const b = params.get('b');
    if (params.get('s') === 'bookings') return `/(provider)/bookings${b ? `?b=${enc(b)}` : ''}`;
    return '/(provider)/dashboard';
  }
  if (seg.length === 1 && POLICY_PAGES.includes(seg[0])) return `/policy/${seg[0]}`;
  if (seg.length === 1 && CATEGORY_PAGES[seg[0]]) return `/category/${CATEGORY_PAGES[seg[0]]}`;
  if (seg.length === 2) {
    const [a, id] = seg;
    if (a === 'listing' || a === 'business' || a === 'plan') return `/${a}/${enc(id)}`;
    if (HOST_PAGE_TYPES.includes(a)) return `/host/${a}/${enc(id)}`;
  }
  if (seg.length === 3 && seg[0] === 'provider' && seg[1] === 'listings') return `/provider/listing-editor?id=${enc(seg[2])}`;
  return null;
}

export function notificationTarget(
  n: { kind?: string | null; refId?: string | null; link?: string | null },
  ctx: LinkContext
): NotificationTarget {
  if (n.link) {
    const screen = SCREENS[n.link];
    if (screen) return { type: 'route', path: typeof screen === 'function' ? screen(ctx) : screen };
    if (/^https:\/\/\S+$/i.test(n.link)) {
      // Our own pages open as the app's screens (website: "Our own pages stay in this tab").
      const own = appPathForWebUrl(n.link, ctx);
      return own ? { type: 'route', path: own } : { type: 'url', url: n.link };
    }
  }

  if (n.kind === 'announcement') return { type: 'route', path: '/notifications' };

  const route = (path: string): NotificationTarget => ({ type: 'route', path });
  const kind = n.kind ?? '';

  // "Add photos to your listing": straight to that listing's editor (website noteTarget).
  if (kind === 'listing_photos') {
    return route(n.refId ? `/provider/listing-editor?id=${encodeURIComponent(n.refId)}` : '/(provider)/dashboard');
  }

  // A cancel request on a booking: the host's inbox on that booking, or the guest's trips (by side,
  // as the website's noteTarget).
  if (kind.startsWith('cancel_request')) {
    if (ctx.businessSide) return route(`/(provider)/bookings${n.refId ? `?b=${encodeURIComponent(n.refId)}` : ''}`);
    return route('/trips');
  }
  // A delivery request: the business dashboard, or the guest's trips.
  if (kind.startsWith('delivery')) return route(ctx.businessSide ? '/(provider)/dashboard' : '/trips');
  // A suggested place: the place once it is live, else "My suggestions" (on Home, under Suggest a place).
  if (kind === 'place_suggestion_live' && n.refId) return route(`/listing/${encodeURIComponent(n.refId)}`);
  if (kind.startsWith('place_suggestion')) return route('/(tourist)/home');
  // A trip plan: that plan, or the feed when it was cancelled.
  if (kind.startsWith('plan_')) return route(kind === 'plan_cancelled' || !n.refId ? '/feed' : `/plan/${encodeURIComponent(n.refId)}`);

  // A guest's own bookings open their confirmation (which also shows a cancellation) or their
  // request page; anything else about a booking is the host's inbox.
  if (!kind.startsWith('booking_')) return null;
  if (!n.refId) return route(ctx.businessSide ? '/(provider)/bookings' : '/trips');
  const own = ctx.bookings.find((b) => b.id === n.refId);
  if (own) {
    if (own.status === 'pending') return route(`/request-sent/${own.id}`);
    if (own.status === 'confirmed' || own.status === 'cancelled') return route(`/confirmed/${own.id}`);
    return route('/trips');
  }
  // The host's inbox opens on that booking (website: /provider/dashboard?s=bookings&b=<id>).
  return route(ctx.isHost ? `/(provider)/bookings?b=${encodeURIComponent(n.refId)}` : '/trips');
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
