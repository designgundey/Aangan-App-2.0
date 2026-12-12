import { sampleListings } from '@/data/sampleListings';
import { ALL_PLACES, placeMatches, TOWN_CHOICES } from '@/lib/discoveryFilters';

describe('place search across the Darjeeling hills', () => {
  it('knows every place, the town roads and villages too, with no name twice', () => {
    const names = ALL_PLACES.map((p) => p.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    for (const n of ['lebong', 'chowrasta', 'jorebunglow', 'kalimpong', 'mungpoo']) expect(names).toContain(n);
    expect(ALL_PLACES.length).toBeGreaterThan(80);
  });

  it('suggests places by their start first, then anywhere in a name or another spelling', () => {
    expect(placeMatches('leb')[0]).toBe('Lebong');
    expect(placeMatches('ghoom')).toContain('Ghum');
    expect(placeMatches('the mall')).toContain('Chowrasta');
    expect(placeMatches('')).toContain('Darjeeling');
    expect(placeMatches('mumbai')).toContain('Mumbai'); // cities across India are known too
    expect(placeMatches('zzqx')).toEqual([]);
  });

  it('lists the main towns first in the filter, then the rest', () => {
    expect(TOWN_CHOICES[0]).toBe('Darjeeling');
    expect(TOWN_CHOICES).toContain('Lebong');
    expect(new Set(TOWN_CHOICES.map((n) => n.toLowerCase())).size).toBe(TOWN_CHOICES.length);
  });

  it('finds listings by another spelling of their place, offline', () => {
    expect(sampleListings({ q: 'ghoom' }).some((it) => /ghum/i.test(it.location))).toBe(true);
  });
});
