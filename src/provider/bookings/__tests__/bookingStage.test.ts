import { STRINGS, type StringKey } from '@/i18n/strings';

import { bookingStage, cancelledTitle, journeySteps, niceTime, reasonLine, rideLine, stageStatus } from '../bookingStage';

const t = (key: StringKey, vars?: Record<string, string | number>) =>
  String(STRINGS.en[key]).replace(/\{(\w+)\}/g, (_, k) => String(vars?.[k] ?? `{${k}}`));
const keys = (steps: { key: StringKey; done: boolean }[]) => steps.map((s) => `${s.key}:${s.done ? 1 : 0}`);

describe('host booking card logic (website BookingCard)', () => {
  it('reads the stage and the status tag', () => {
    expect(bookingStage({ status: 'pending' })).toBe(0);
    expect(bookingStage({ status: 'confirmed', completed: true })).toBe(3);
    expect(bookingStage({ status: 'declined' })).toBe(-1);
    expect(stageStatus(0, true).key).toBe('agBkStSent');
    expect(stageStatus(0, false).key).toBe('agBkStPayWait');
    expect(stageStatus(-1, true, true)).toEqual({ key: 'agBkStNoShow', tone: 'no' });
  });

  it('shows "You accepted" when the host yes is due or accepted_at says it was given', () => {
    expect(keys(journeySteps(0, true))).toEqual(['agBkStSent:1', 'agBkStAccepted:0', 'agBkStGuestConf:0', 'agBkStDone:0']);
    // Waiting on the guest's payment: no host step.
    expect(keys(journeySteps(0, false))).toEqual(['agBkStSent:1', 'agBkStGuestConf:0', 'agBkStDone:0']);
    expect(keys(journeySteps(0, false, { acceptedAt: '2026-11-30T10:00:00Z' }))).toContain('agBkStAccepted:0');
    expect(keys(journeySteps(2, false))).toEqual(['agBkStSent:1', 'agBkStAccepted:1', 'agBkStGuestConf:1', 'agBkStDone:0']);
  });

  it('adds a cancel request, and a kept booking', () => {
    const req = { reason: 'plans_changed', note: null, late: false };
    expect(keys(journeySteps(2, false, { cancelRequest: req }))).toContain('agBkCxHreq:1');
    expect(keys(journeySteps(3, false, { cancelRequest: req }))).not.toContain('agBkCxHreq:1');
    expect(keys(journeySteps(2, false, { cancelRequestKept: true })).slice(-3)).toEqual(['agBkCxHreq:1', 'agBkStKept:1', 'agBkStDone:0']);
  });

  it('says who cancelled, and keeps a decline after a sync', () => {
    expect(cancelledTitle({ status: 'declined' })).toBe('agBkDeclined');
    expect(cancelledTitle({ status: 'cancelled', host: { declined: true, cancelledBy: 'host' } })).toBe('agBkDeclined');
    expect(cancelledTitle({ status: 'cancelled', host: { cancelledBy: 'host' } })).toBe('agBkCxYouCancelled');
    expect(cancelledTitle({ status: 'cancelled', host: { cancelledBy: 'guest' } })).toBe('agBkCxByGuest');
    expect(cancelledTitle({ status: 'cancelled', host: { cancelledBy: 'admin' } })).toBe('agBkCxByTeam');
    expect(cancelledTitle({ status: 'cancelled', host: { cancelledBy: 'host', cancelReason: 'no_show' } })).toBe('agBkCxNoShowHost');
    expect(cancelledTitle({ status: 'cancelled' })).toBeNull();
  });

  it('writes the reason line and the ride line', () => {
    expect(reasonLine(t, 'fully_booked', 'sorry')).toBe('Reason: Fully booked for these dates · sorry');
    expect(reasonLine(t, null, null)).toBe('');
    expect(niceTime('09:30')).toBe('9:30 am');
    expect(niceTime('12:05')).toBe('12:05 pm');
    expect(niceTime('00:15')).toBe('12:15 am');
    expect(rideLine(t, { pickupTime: '14:00', pickupPlace: 'Siliguri', dropPlace: null, days: 2 })).toBe('Pickup 2:00 pm · Siliguri → … · 2 days');
    expect(rideLine(t, { days: 1 })).toBe('1 day');
    expect(rideLine(t, undefined)).toBe('');
  });
});
