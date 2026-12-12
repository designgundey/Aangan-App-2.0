jest.mock('@/ag', () => ({}));
jest.mock('react-native-svg', () => ({}));

import { signLines } from '../NameArt';

describe('signLines: the name on the onboarding signboard', () => {
  it('keeps a short name on one big line', () => {
    expect(signLines('Pine Nook')).toEqual({ lines: ['Pine Nook'], size: 40 });
  });
  it('splits a longer name at the space nearest the middle', () => {
    expect(signLines('Your Homestay Name').lines).toEqual(['Your Homestay', 'Name']);
    expect(signLines('Kanchenjunga View Retreat').lines).toEqual(['Kanchenjunga', 'View Retreat']);
  });
  it('shrinks the size as the longest line grows, never above the cap', () => {
    const a = signLines('Kanchenjunga View Retreat').size;
    const b = signLines('Kanchenjungaviewretreatandcafe').size;
    expect(a).toBeLessThanOrEqual(34);
    expect(b).toBeLessThan(a);
  });
  it('tidies spaces', () => {
    expect(signLines('  Tea   House ').lines).toEqual(['Tea House']);
  });
});
