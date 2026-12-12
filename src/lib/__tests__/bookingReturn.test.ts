import { bookingTypeOf } from '@/state/store';
import { clearBookingDraft, getBookingDraft, saveBookingDraft } from '../bookingDraft';
import { returnTo } from '../returnTo';

// Audit 2026-12-12: guide bookings were stored as stays ("X confirmed your stay!"), and signing in
// or buying the pass in the middle of a booking lost the message, pickup time, days, services and
// voucher, and left a stale copy of the form under the new one.
describe('bookingTypeOf', () => {
  it('maps each listing type the server sends', () => {
    expect(bookingTypeOf('homestay')).toBe('stay');
    expect(bookingTypeOf('driver')).toBe('ride');
    expect(bookingTypeOf('guide')).toBe('walk');
  });

  it('prefers the server over a stale local type', () => {
    expect(bookingTypeOf('guide', 'stay')).toBe('walk');
    expect(bookingTypeOf(undefined, 'ride')).toBe('ride');
    expect(bookingTypeOf(null)).toBe('stay');
  });
});

describe('booking draft', () => {
  const form = { check_in: '2026-12-20', check_out: '', guests: 3, notes: 'Pick us up at the gate', pickup_time: '18:30', days: 3, services: ['Tiger Hill'], voucher_id: 'v1' };

  it('keeps the whole form and step per listing until the request goes out', () => {
    saveBookingDraft('L1', form as never, 2);
    expect(getBookingDraft('L1')).toEqual({ form, step: 2 });
    expect(getBookingDraft('L2')).toBeNull();
    clearBookingDraft('L1');
    expect(getBookingDraft('L1')).toBeNull();
  });
});

describe('returnTo', () => {
  const router = () => ({ back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) });

  it('goes back to the booking screen underneath instead of opening a second copy', () => {
    const r = router();
    returnTo(r, '/book/L1?in=2026-12-20&resume=1');
    expect(r.back).toHaveBeenCalled();
    expect(r.replace).not.toHaveBeenCalled();
  });

  it('opens the booking afresh when nothing is underneath, and other places as before', () => {
    const lone = { ...router(), canGoBack: jest.fn(() => false) };
    returnTo(lone, '/book/L1?resume=1');
    expect(lone.replace).toHaveBeenCalledWith('/book/L1?resume=1');
    const r = router();
    returnTo(r, '/saved');
    expect(r.replace).toHaveBeenCalledWith('/saved');
  });
});
