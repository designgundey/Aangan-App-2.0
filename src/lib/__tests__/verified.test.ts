import { showsVerified, verifiedFirst } from '../verified';

const mk = (id: string, type: string, provider_verified: boolean) => ({ id, type, provider_verified });

describe('aangan Verified', () => {
  it('shows only for verified homestays, drivers and guides', () => {
    expect(showsVerified(mk('a', 'homestay', true))).toBe(true);
    expect(showsVerified(mk('b', 'driver', true))).toBe(true);
    expect(showsVerified(mk('c', 'guide', true))).toBe(true);
    expect(showsVerified(mk('d', 'cafe', true))).toBe(false);
    expect(showsVerified(mk('e', 'homestay', false))).toBe(false);
  });

  it('puts verified listings first and keeps the rest in order', () => {
    const list = [mk('1', 'homestay', false), mk('2', 'driver', true), mk('3', 'cafe', true), mk('4', 'homestay', true), mk('5', 'guide', false)];
    expect(verifiedFirst(list).map((x) => x.id)).toEqual(['2', '4', '1', '3', '5']);
  });
});
