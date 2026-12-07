import type { MyBookingDTO } from '@/api/types';
import { canGuestCancel, guestCancelledTitle, guestCancelMode, guestJourney, guestStatus, isCompleted, isLate, tileBuckets } from '@/lib/myTrips';

const NOW = new Date('2026-12-03T00:00:00');
const bk = (o: Partial<MyBookingDTO>): MyBookingDTO => ({
  id: 'b', user_id: 'u', listing_id: 'l', listing_type: 'homestay', listing_title: 'Stay', check_in: null, check_out: null,
  guests: 2, notes: null, status: 'pending_payment', created_at: '2026-12-01T00:00:00Z', ...o,
});

describe('My trip rules (website TripStats / TripCard)', () => {
  it('a confirmed booking completes after its last day, or when it has no date', () => {
    expect(isCompleted(bk({ status: 'confirmed', check_in: '2026-11-20', check_out: '2026-11-22' }), NOW)).toBe(true);
    expect(isCompleted(bk({ status: 'confirmed', check_in: '2026-12-10' }), NOW)).toBe(false);
    expect(isCompleted(bk({ status: 'confirmed' }), NOW)).toBe(true);
    expect(isCompleted(bk({ status: 'accepted', check_in: '2026-11-01' }), NOW)).toBe(false);
  });

  it('splits bookings into the four tiles', () => {
    const list = [
      bk({ id: 'up', status: 'confirmed', check_in: '2026-12-20' }),
      bk({ id: 'wait', status: 'pending_payment', check_in: '2026-12-20' }),
      bk({ id: 'acc', status: 'accepted', check_in: '2026-12-20' }),
      bk({ id: 'done', status: 'confirmed', check_in: '2026-11-01', check_out: '2026-11-02' }),
      bk({ id: 'cx', status: 'cancelled' }),
    ];
    const t = tileBuckets(list, NOW);
    expect(t.upcoming.map((b) => b.id)).toEqual(['up']);
    expect(t.waiting.map((b) => b.id)).toEqual(['wait', 'acc']);
    expect(t.completed.map((b) => b.id)).toEqual(['done']);
    expect(t.cancelled.map((b) => b.id)).toEqual(['cx']);
    expect(t.all).toHaveLength(5);
  });

  it('a cancel under 24 hours before the start (India time) is late', () => {
    expect(isLate({ check_in: '2026-12-03', pickup_time: '18:00' }, new Date('2026-12-03T06:00:00+05:30'))).toBe(true);
    expect(isLate({ check_in: '2026-12-10', pickup_time: null }, new Date('2026-12-03T06:00:00+05:30'))).toBe(false);
    expect(isLate({ check_in: null }, NOW)).toBe(false);
  });

  it('the journey shows Host accepted only when the host had to say yes, and a kept cancel request', () => {
    expect(guestJourney(bk({ status: 'confirmed' }), false).map((s) => s.key)).toEqual(['mtJSent', 'mtJBooked', 'mtCompleted']);
    const asked = guestJourney(bk({ status: 'pending_payment', awaiting_host: true }), false);
    expect(asked.map((s) => [s.key, s.done])).toEqual([['mtJSent', true], ['mtJAcc', false], ['mtJBooked', false], ['mtCompleted', false]]);
    const kept = guestJourney(bk({ status: 'confirmed', accepted_at: '2026-12-01', cancel_request_kept: true }), false);
    expect(kept.map((s) => s.key)).toEqual(['mtJSent', 'mtJAcc', 'mtJBooked', 'mtJCxReq', 'mtJKept', 'mtCompleted']);
    expect(guestJourney(bk({ status: 'confirmed' }), true).at(-1)).toEqual({ key: 'mtCompleted', done: true });
  });

  it('says who cancelled and the status tag', () => {
    expect(guestCancelledTitle(bk({ status: 'cancelled', cancel_reason: 'no_show', cancelled_by: 'host' }))).toBe('mtCxNoShowYou');
    expect(guestCancelledTitle(bk({ status: 'cancelled', declined: true, cancelled_by: 'host' }))).toBe('mtCxDeclined');
    expect(guestCancelledTitle(bk({ status: 'cancelled', cancelled_by: 'guest' }))).toBe('mtCxByYou');
    expect(guestStatus(bk({ status: 'pending_payment', awaiting_host: true }), false).key).toBe('mtStAwaiting');
    expect(guestStatus(bk({ status: 'confirmed' }), true)).toEqual({ key: 'mtCompleted', tone: 'ok' });
    expect(guestStatus(bk({ status: 'accepted' }), false).tone).toBe('info');
  });
});

describe('traveller cancel rule (website TripCard cancelMode / canCancel)', () => {
  it('a confirmed booking can only be asked to cancel; accepted cancels at once; a request is withdrawn', () => {
    expect(guestCancelMode('confirmed')).toBe('guest_request');
    expect(guestCancelMode('accepted')).toBe('guest_cancel');
    expect(guestCancelMode('pending_payment')).toBe('guest_withdraw');
    expect(guestCancelMode('pending')).toBe('guest_withdraw');
  });
  it('shows the cancel button only on a live booking ahead with no cancel request out', () => {
    expect(canGuestCancel({ status: 'confirmed' }, false)).toBe(true);
    expect(canGuestCancel({ status: 'confirmed', cancelRequested: true }, false)).toBe(false);
    expect(canGuestCancel({ status: 'confirmed' }, true)).toBe(false);
    expect(canGuestCancel({ status: 'cancelled' }, false)).toBe(false);
    expect(canGuestCancel({ status: 'declined' }, false)).toBe(false);
    expect(canGuestCancel({ status: 'accepted' }, false)).toBe(true);
  });
});
