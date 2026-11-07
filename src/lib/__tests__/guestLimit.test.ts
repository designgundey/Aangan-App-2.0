import { maxGuestsFor } from '../guestLimit';

describe('maxGuestsFor', () => {
  it('uses the number the server sends', () => {
    expect(maxGuestsFor({ type: 'homestay', max_guests: 4, extras: { capacity: 12 } })).toBe(4);
  });

  it('falls back to the server rule for older servers', () => {
    expect(maxGuestsFor({ type: 'driver', extras: { seats: 5 } })).toBe(5);
    expect(maxGuestsFor({ type: 'driver', extras: {} })).toBe(6);
    expect(maxGuestsFor({ type: 'homestay', extras: { capacity: 3 } })).toBe(3);
    expect(maxGuestsFor({ type: 'guide', extras: null })).toBe(10);
    expect(maxGuestsFor({ type: 'homestay', max_guests: 0, extras: { capacity: 'x' } })).toBe(10);
  });
});
