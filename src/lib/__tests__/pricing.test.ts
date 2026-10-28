import { guestsNightsLabel, homestayTotal } from '../pricing';

describe('homestayTotal', () => {
  it('is per person per night, as on the website', () => {
    expect(homestayTotal(1800, 2, 2)).toBe(7200);
    expect(homestayTotal(1800, 1, 1)).toBe(1800);
    expect(homestayTotal(1500, 3, 4)).toBe(18000);
  });

  it('does not depend on rooms: the same guests and nights cost the same', () => {
    // There is no rooms argument. This guards against it coming back.
    expect(homestayTotal.length).toBe(3);
  });

  it('never prices a stay at less than one guest and one night', () => {
    expect(homestayTotal(1000, 0, 0)).toBe(1000);
    expect(homestayTotal(1000, -2, 3)).toBe(3000);
  });

  it('is zero for an unpriced or invalid rate', () => {
    expect(homestayTotal(0, 2, 2)).toBe(0);
    expect(homestayTotal(-5, 2, 2)).toBe(0);
    expect(homestayTotal(NaN, 2, 2)).toBe(0);
  });
});

describe('guestsNightsLabel', () => {
  const words = { guest: 'guest', guests: 'guests', night: 'night', nights: 'nights' };

  it('pluralises each part on its own', () => {
    expect(guestsNightsLabel(2, 3, words)).toBe('2 guests · 3 nights');
    expect(guestsNightsLabel(1, 1, words)).toBe('1 guest · 1 night');
    expect(guestsNightsLabel(1, 4, words)).toBe('1 guest · 4 nights');
  });
});
