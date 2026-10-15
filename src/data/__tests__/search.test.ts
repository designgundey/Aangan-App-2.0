import { queryFromParams, toSearchParams } from '../search';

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
