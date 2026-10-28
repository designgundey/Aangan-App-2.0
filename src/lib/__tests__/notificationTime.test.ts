import { relativeTime } from '../relativeTime';

// Local-time dates, so the day boundaries mean what they do on the phone.
const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).getTime();

describe('relativeTime', () => {
  const now = at(2026, 10, 28, 11, 30);

  it('says "Just now" inside a minute', () => {
    expect(relativeTime(now - 20_000, now)).toBe('Just now');
  });

  it('shows only the time for today', () => {
    expect(relativeTime(at(2026, 10, 28, 10, 35), now)).toMatch(/10:35/);
    expect(relativeTime(at(2026, 10, 28, 10, 35), now)).not.toMatch(/Yesterday/);
  });

  it('says Yesterday, with the time, for the previous calendar day even when it is under 24 hours ago', () => {
    // 12:46 yesterday is 22h44m before 11:30 today: the old code showed a bare "12:46 PM".
    const out = relativeTime(at(2026, 10, 27, 12, 46), now);
    expect(out).toMatch(/^Yesterday, /);
    expect(out).toMatch(/12:46/);
  });

  it('gives the date and time for anything older', () => {
    const out = relativeTime(at(2026, 10, 20, 9, 5), now);
    expect(out).toMatch(/20/);
    expect(out).toMatch(/9:05/);
    expect(out).not.toMatch(/Yesterday/);
  });
});
