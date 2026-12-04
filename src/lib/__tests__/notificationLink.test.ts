import { isBookingNote, noteTone, notificationTarget, type LinkContext } from '../notificationLink';

const traveller: LinkContext = { bookings: [{ id: 'b1', status: 'pending' }, { id: 'b2', status: 'confirmed' }], isHost: false, businessSide: false };
const host: LinkContext = { bookings: [], isHost: true, businessSide: true };

describe('notificationTarget', () => {
  it('opens the screen a team message was sent with', () => {
    expect(notificationTarget({ kind: 'announcement', link: 'feed' }, traveller)).toEqual({ type: 'route', path: '/feed' });
    expect(notificationTarget({ kind: 'announcement', link: 'host_plan' }, host)).toEqual({ type: 'route', path: '/(provider)/dashboard' });
    expect(notificationTarget({ kind: 'announcement', link: 'home' }, traveller)).toEqual({ type: 'route', path: '/(tourist)/home' });
    expect(notificationTarget({ kind: 'announcement', link: 'home' }, host)).toEqual({ type: 'route', path: '/(provider)/dashboard' });
    expect(notificationTarget({ kind: 'announcement', link: 'https://aanganerp.in/events' }, traveller)).toEqual({ type: 'url', url: 'https://aanganerp.in/events' });
  });

  it('opens the listing a photos reminder is about', () => {
    expect(notificationTarget({ kind: 'listing_photos', refId: 'l 1' }, host)).toEqual({ type: 'route', path: '/provider/listing-editor?id=l%201' });
    expect(notificationTarget({ kind: 'listing_photos' }, host)).toEqual({ type: 'route', path: '/(provider)/dashboard' });
  });

  it('falls back to the Activity list for a team message with no or an unknown link', () => {
    expect(notificationTarget({ kind: 'announcement' }, traveller)).toEqual({ type: 'route', path: '/notifications' });
    expect(notificationTarget({ kind: 'announcement', link: 'javascript:alert(1)' }, traveller)).toEqual({ type: 'route', path: '/notifications' });
  });

  it('routes booking notices as before', () => {
    expect(notificationTarget({ kind: 'booking_accepted', refId: 'b1' }, traveller)).toEqual({ type: 'route', path: '/request-sent/b1' });
    expect(notificationTarget({ kind: 'booking_confirmed', refId: 'b2' }, traveller)).toEqual({ type: 'route', path: '/confirmed/b2' });
    expect(notificationTarget({ kind: 'booking_request', refId: 'zz' }, host)).toEqual({ type: 'route', path: '/(provider)/bookings?b=zz' });
    expect(notificationTarget({ kind: 'booking_request', refId: 'zz' }, traveller)).toEqual({ type: 'route', path: '/trips' });
    expect(notificationTarget({ kind: 'other' }, traveller)).toBeNull();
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
