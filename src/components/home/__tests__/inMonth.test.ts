jest.mock('@/ag', () => ({}));
jest.mock('@/data/useListings', () => ({}));
jest.mock('@/i18n', () => ({}));

import { inMonth } from '../FestivalMonths';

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
