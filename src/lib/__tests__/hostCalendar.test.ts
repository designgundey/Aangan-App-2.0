import { hostWeek, weekLabel } from '../hostCalendar';

const from = new Date(2026, 9, 28); // 28 Oct 2026

describe('hostWeek', () => {
  it('is seven free days with no bookings, crossing the month end', () => {
    const week = hostWeek([], from);
    expect(week.map((d) => d.day)).toEqual([28, 29, 30, 31, 1, 2, 3]);
    expect(week.every((d) => d.state === 'free')).toBe(true);
    expect(weekLabel(week)).toBe('OCTOBER – NOVEMBER');
  });

  it('treats a stay as nights, so checkout day is free', () => {
    const week = hostWeek(
      [{ checkIn: '2026-10-29', checkOut: '2026-10-31', status: 'confirmed' }],
      from
    );
    expect(week.map((d) => d.state)).toEqual([
      'free', 'booked', 'booked', 'free', 'free', 'free', 'free',
    ]);
  });

  it('marks unpaid requests as holds and lets booked win', () => {
    const week = hostWeek(
      [
        { checkIn: '2026-10-28', checkOut: '2026-10-30', status: 'pending' },
        { checkIn: '2026-10-29', checkOut: '2026-10-30', status: 'accepted' },
      ],
      from
    );
    expect(week[0].state).toBe('hold');
    expect(week[1].state).toBe('booked');
  });

  it('ignores cancelled, declined and undated bookings', () => {
    const week = hostWeek(
      [
        { checkIn: '2026-10-28', checkOut: '2026-11-02', status: 'cancelled' },
        { checkIn: '2026-10-28', checkOut: '2026-11-02', status: 'declined' },
        { status: 'confirmed' },
      ],
      from
    );
    expect(week.every((d) => d.state === 'free')).toBe(true);
  });
});
