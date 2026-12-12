import { appPathForWebUrl, isBookingNote, noteTone, notificationTarget, type LinkContext } from '../notificationLink';

const traveller: LinkContext = { bookings: [{ id: 'b1', status: 'pending' }, { id: 'b2', status: 'confirmed' }], isHost: false, businessSide: false };
const host: LinkContext = { bookings: [], isHost: true, businessSide: true };

describe('notificationTarget', () => {
  it('opens the screen a team message was sent with', () => {
    expect(notificationTarget({ kind: 'announcement', link: 'feed' }, traveller)).toEqual({ type: 'route', path: '/feed' });
    expect(notificationTarget({ kind: 'announcement', link: 'host_plan' }, host)).toEqual({ type: 'route', path: '/(provider)/dashboard' });
    expect(notificationTarget({ kind: 'announcement', link: 'home' }, traveller)).toEqual({ type: 'route', path: '/(tourist)/home' });
    expect(notificationTarget({ kind: 'announcement', link: 'home' }, host)).toEqual({ type: 'route', path: '/(provider)/dashboard' });
    expect(notificationTarget({ kind: 'announcement', link: 'https://example.org/events' }, traveller)).toEqual({ type: 'url', url: 'https://example.org/events' });
  });

  it('opens a link to our own site as the app screen it maps to (website: same tab)', () => {
    const r = (path: string) => ({ type: 'route', path });
    expect(notificationTarget({ kind: 'announcement', link: 'https://aanganerp.in/events' }, traveller)).toEqual(r('/category/event'));
    expect(notificationTarget({ kind: 'announcement', link: 'https://www.aanganerp.in/listing/l1' }, traveller)).toEqual(r('/listing/l1'));
    expect(notificationTarget({ kind: 'announcement', link: 'https://aanganerp.in/some/unknown/page' }, traveller))
      .toEqual({ type: 'url', url: 'https://aanganerp.in/some/unknown/page' });
  });


  it('opens the listing a photos reminder is about', () => {
    expect(notificationTarget({ kind: 'listing_photos', refId: 'l 1' }, host)).toEqual({ type: 'route', path: '/provider/listing-editor?id=l%201' });
    expect(notificationTarget({ kind: 'listing_photos' }, host)).toEqual({ type: 'route', path: '/(provider)/dashboard' });
  });

  it('falls back to the Activity list for a team message with no or an unknown link', () => {
    expect(notificationTarget({ kind: 'announcement' }, traveller)).toEqual({ type: 'route', path: '/notifications' });
    expect(notificationTarget({ kind: 'announcement', link: 'javascript:alert(1)' }, traveller)).toEqual({ type: 'route', path: '/notifications' });
  });

  it('routes booking notices by side, as the website (traveller: my trips, read fresh)', () => {
    // Not from the phone's copy: b1 is stored as pending, but a decline or expiry must not open "Request sent".
    expect(notificationTarget({ kind: 'booking_declined', refId: 'b1' }, traveller)).toEqual({ type: 'route', path: '/trips' });
    expect(notificationTarget({ kind: 'booking_confirmed', refId: 'b2' }, traveller)).toEqual({ type: 'route', path: '/trips' });
    expect(notificationTarget({ kind: 'booking_no_show', refId: 'b2' }, traveller)).toEqual({ type: 'route', path: '/trips' });
    // A host travelling (traveller side) sees their own trips, not their inbox.
    expect(notificationTarget({ kind: 'booking_confirmed', refId: 'q1' }, { ...host, businessSide: false })).toEqual({ type: 'route', path: '/trips' });
    expect(notificationTarget({ kind: 'booking_request', refId: 'zz' }, host)).toEqual({ type: 'route', path: '/(provider)/bookings?b=zz' });
    expect(notificationTarget({ kind: 'booking_request', refId: 'zz' }, traveller)).toEqual({ type: 'route', path: '/trips' });
    expect(notificationTarget({ kind: 'other' }, traveller)).toBeNull();
  });
});

describe('notificationTarget, every kind the website routes (noteTarget)', () => {
  const r = (path: string) => ({ type: 'route', path });
  it('cancel requests: the host inbox on that booking, or my trips', () => {
    expect(notificationTarget({ kind: 'cancel_request', refId: 'b9' }, host)).toEqual(r('/(provider)/bookings?b=b9'));
    expect(notificationTarget({ kind: 'cancel_request_kept', refId: 'b9' }, traveller)).toEqual(r('/trips'));
    expect(notificationTarget({ kind: 'cancel_request_withdrawn' }, host)).toEqual(r('/(provider)/bookings'));
  });
  it('booking notices with no booking id: the inbox or my trips', () => {
    expect(notificationTarget({ kind: 'booking_request' }, host)).toEqual(r('/(provider)/bookings'));
    expect(notificationTarget({ kind: 'booking_confirmed' }, traveller)).toEqual(r('/trips'));
  });
  it('delivery: the business dashboard or my trips', () => {
    expect(notificationTarget({ kind: 'delivery_request', refId: 'x' }, host)).toEqual(r('/(provider)/dashboard'));
    expect(notificationTarget({ kind: 'delivery_accepted' }, traveller)).toEqual(r('/trips'));
  });
  it('place suggestions: the live place, else my suggestions on Home', () => {
    expect(notificationTarget({ kind: 'place_suggestion_live', refId: 's1' }, traveller)).toEqual(r('/listing/s1'));
    expect(notificationTarget({ kind: 'place_suggestion_live' }, traveller)).toEqual(r('/(tourist)/home'));
    expect(notificationTarget({ kind: 'place_suggestion_rejected', refId: 's1' }, traveller)).toEqual(r('/(tourist)/home'));
  });
  it('trip plans: the plan, or the feed when it was cancelled', () => {
    expect(notificationTarget({ kind: 'plan_joined', refId: 'p1' }, traveller)).toEqual(r('/plan/p1'));
    expect(notificationTarget({ kind: 'plan_cancelled', refId: 'p1' }, traveller)).toEqual(r('/feed'));
    expect(notificationTarget({ kind: 'plan_message' }, traveller)).toEqual(r('/feed'));
  });
});

describe('appPathForWebUrl', () => {
  const at = (url: string, ctx: LinkContext = traveller) => appPathForWebUrl(url, ctx);
  it('maps the website routes to app screens', () => {
    expect(at('https://aanganerp.in/')).toBe('/(tourist)/home');
    expect(at('https://aanganerp.in', host)).toBe('/(provider)/dashboard');
    expect(at('https://aanganerp.in/feed?post=9')).toBe('/feed?post=9');
    expect(at('https://aanganerp.in/my-trips')).toBe('/trips');
    expect(at('https://aanganerp.in/dashboard?s=language')).toBe('/language');
    expect(at('https://aanganerp.in/dashboard?s=tdash')).toBe('/traveller-dashboard');
    expect(at('https://aanganerp.in/provider/dashboard?s=bookings&b=b1')).toBe('/(provider)/bookings?b=b1');
    expect(at('https://aanganerp.in/provider/listings/l1')).toBe('/provider/listing-editor?id=l1');
    expect(at('https://aanganerp.in/homestay/rabis-home')).toBe('/host/homestay/rabis-home');
    expect(at('https://aanganerp.in/plan/p1')).toBe('/plan/p1');
    expect(at('https://aanganerp.in/terms')).toBe('/policy/terms');
    expect(at('https://aanganerp.in/delete-account')).toBe('/policy/delete-account');
    expect(at('https://aanganerp.in/policies')).toBe('/legal');
    expect(at('https://aanganerp.in/search?q=tea')).toBe('/category/all?q=tea');
  });
  it('leaves other sites and unknown pages to the browser', () => {
    expect(at('https://example.org/feed')).toBeNull();
    expect(at('https://aanganerp.in.evil.com/feed')).toBeNull();
    expect(at('https://aanganerp.in/media/x.jpg')).toBeNull();
  });
});

describe('noteTone (website lib/notificationLink.ts)', () => {
  it('colours a booking notice by what happened', () => {
    expect(noteTone('booking_confirmed')).toBe('ok');
    expect(noteTone('cancel_request_kept')).toBe('ok');
    expect(noteTone('booking_request')).toBe('pending');
    expect(noteTone('delivery_request')).toBe('pending');
    expect(noteTone('booking_declined')).toBe('fail');
    expect(noteTone('booking_expired')).toBe('fail');
  });

  it('gives anything else no tone', () => {
    expect(noteTone('announcement')).toBeNull();
    expect(noteTone(undefined)).toBeNull();
  });

  it('knows a booking notice', () => {
    expect(isBookingNote('booking_cancelled')).toBe(true);
    expect(isBookingNote('cancel_request')).toBe(true);
    expect(isBookingNote('announcement')).toBe(false);
  });
});
