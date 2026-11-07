import { formatTripDates, queryFromParams, toSearchParams } from '../search';

// The website's lib/dates.ts formatTripDates writes the same strings on its trip cards.
describe('formatTripDates', () => {
  it('writes a range inside one month with the month once', () => {
    expect(formatTripDates('2026-11-20', '2026-11-22')).toBe('20 - 22 Nov 2026');
  });
  it('writes a range across months with both months (en-IN writes "Sept", as the website does)', () => {
    expect(formatTripDates('2026-08-28', '2026-09-02')).toBe('28 Aug - 2 Sept 2026');
  });
  it('writes one day, and reads full timestamps', () => {
    expect(formatTripDates('2026-08-20T00:00:00.000Z')).toBe('20 Aug 2026');
    expect(formatTripDates('2026-08-20', '2026-08-20')).toBe('20 Aug 2026');
  });
  it('uses the year the stay ends in', () => {
    expect(formatTripDates('2026-12-30', '2027-01-02')).toBe('30 Dec - 2 Jan 2027');
  });
  it('is empty without a check-in', () => {
    expect(formatTripDates(null, null)).toBe('');
  });
});

describe('search route parameters', () => {
  it('keeps the selected date range when a home search becomes a result route', () => {
    const query = queryFromParams({
      dest: 'Kurseong',
      in: '2026-11-10',
      out: '2026-11-13',
      adults: '3',
    });

    expect(query).toMatchObject({
      dest: 'Kurseong',
      checkIn: '2026-11-10',
      checkOut: '2026-11-13',
      adults: 3,
    });
    expect(toSearchParams(query)).toContain('in=2026-11-10');
    expect(toSearchParams(query)).toContain('out=2026-11-13');
  });
});
