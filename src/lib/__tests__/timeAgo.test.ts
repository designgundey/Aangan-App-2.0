import { ago } from '../timeAgo';

const NOW = Date.parse('2026-10-28T12:00:00.000Z');
const before = (ms: number) => new Date(NOW - ms).toISOString();

describe('ago', () => {
  it('reads like a feed', () => {
    expect(ago(before(20_000), NOW)).toEqual({ unit: 'now' });
    expect(ago(before(5 * 60_000), NOW)).toEqual({ unit: 'min', count: 5 });
    expect(ago(before(3 * 3_600_000), NOW)).toEqual({ unit: 'h', count: 3 });
    expect(ago(before(2 * 86_400_000), NOW)).toEqual({ unit: 'd', count: 2 });
    expect(ago(before(10 * 86_400_000), NOW).unit).toBe('date');
  });
});
