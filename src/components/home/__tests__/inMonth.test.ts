import { festDate, inMonth, monthsAway } from '../festDate';

describe('inMonth (Home festival month bar)', () => {
  it('reads one month or a pair from the month text', () => {
    expect(inMonth({ extras: { month: 'November' } } as never, 10)).toBe(true);
    expect(inMonth({ extras: { month: 'October/November' } } as never, 9)).toBe(true);
    expect(inMonth({ extras: { month: 'October/November' } } as never, 10)).toBe(true);
    expect(inMonth({ extras: { month: 'October/November' } } as never, 11)).toBe(false);
  });

  it('falls back to the event date', () => {
    expect(inMonth({ extras: { event_date: '2026-05-12' } } as never, 4)).toBe(true);
    expect(inMonth({ extras: { event_date: '2026-05-12' } } as never, 5)).toBe(false);
  });

  it('says no when there is nothing to go on', () => {
    expect(inMonth({ extras: {} } as never, 0)).toBe(false);
    expect(inMonth({} as never, 0)).toBe(false);
  });
});

describe('festDate: the big date on a festival bar', () => {
  it('shows the day over the month when there is a date', () => {
    expect(festDate({ extras: { event_date: '2026-10-14' } })).toEqual({ big: '14', small: 'OCT' });
  });
  it('shows the month, and where a span ends', () => {
    expect(festDate({ extras: { month: 'May' } })).toEqual({ big: 'MAY', small: '' });
    expect(festDate({ extras: { month: 'October/November' } })).toEqual({ big: 'OCT', small: 'to NOV' });
  });
  it('runs a span over the new year from December to January', () => {
    expect(festDate({ extras: { month: 'December/January' } })).toEqual({ big: 'DEC', small: 'to JAN' });
  });
  it('shows a dot when there is no month at all', () => {
    expect(festDate({ extras: {} })).toEqual({ big: '•', small: '' });
  });
});

describe('monthsAway: soonest festival first', () => {
  const dec = new Date(2026, 11, 12);
  it('counts months from now, wrapping round the year', () => {
    expect(monthsAway({ extras: { month: 'December' } }, dec)).toBe(0);
    expect(monthsAway({ extras: { month: 'January' } }, dec)).toBe(1);
    expect(monthsAway({ extras: { month: 'October/November' } }, dec)).toBe(10);
  });
  it('puts a festival with no month last', () => {
    expect(monthsAway({ extras: {} }, dec)).toBe(12);
  });
});
