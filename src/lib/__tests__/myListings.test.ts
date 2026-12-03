import { experienceOptions, groupListings, languageOptions, last10, offerCount, photoCount, splitLangs } from '../myListings';

const L = (id: string, type: string, created_at: string, extras: Record<string, unknown> = {}) => ({ id, type, created_at, extras });

describe('groupListings', () => {
  const all = [
    L('a', 'cafe', '2026-01-01'),
    L('b', 'homestay', '2026-02-01', { available: false }),
    L('c', 'homestay', '2026-03-01'),
  ];

  it('puts the business kind first and the newest first within a kind', () => {
    const g = groupListings(all, 'homestay');
    expect(g.map(([k, ls]) => [k, ls.map((l) => l.id)])).toEqual([['homestay', ['c', 'b']], ['cafe', ['a']]]);
  });

  it('filters by Taking bookings and drops empty kinds', () => {
    expect(groupListings(all, 'homestay', 'off').map(([k, ls]) => [k, ls.map((l) => l.id)])).toEqual([['homestay', ['b']]]);
    expect(groupListings(all, 'homestay', 'on').map(([k]) => k)).toEqual(['homestay', 'cafe']);
  });
});

describe('counts', () => {
  it('counts offers by kind and photos', () => {
    expect(offerCount(L('a', 'homestay', '', { rooms: [{}, {}] }))).toBe(2);
    expect(offerCount(L('a', 'driver', '', { routes: [{}] }))).toBe(1);
    expect(offerCount(L('a', 'cafe', '', { rooms: [{}] }))).toBe(0);
    expect(photoCount(L('a', 'cafe', '', { images: ['x', 'y', 'z'] }))).toBe(3);
  });
});

describe('profile pickers', () => {
  it('reads languages as the four known names plus any other', () => {
    expect(splitLangs('nepali, Hindi, nepali, Lepcha')).toEqual(['Nepali', 'Hindi', 'Lepcha']);
    expect(languageOptions(['Nepali', 'Lepcha'])).toEqual(['English', 'Hindi', 'Nepali', 'Bengali', 'Lepcha']);
  });

  it('offers 0-40 years, keeping an older value above 40', () => {
    expect(experienceOptions('')).toHaveLength(41);
    expect(experienceOptions(55).slice(-1)).toEqual([55]);
    expect(experienceOptions(90)).toHaveLength(41);
  });

  it('compares phone numbers on their last ten digits', () => {
    expect(last10('+91 98765-43210')).toBe(last10('9876543210'));
  });
});
