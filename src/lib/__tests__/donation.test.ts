import {
  DONATION_DEFAULT_PAISE,
  donationPaise,
  donationRupees,
  isValidDonation,
} from '../donation';
import { brand, roughCount } from '@/content/pages';

/** The website's Donate page rules (frontend/src/pages/Donate.tsx), which the app copies. */
describe('donationPaise', () => {
  it('uses the chosen preset while the custom field is empty', () => {
    expect(donationPaise(DONATION_DEFAULT_PAISE, '')).toBe(25000);
    expect(donationPaise(10000, '   ')).toBe(10000);
  });

  it('lets a custom entry win over the preset', () => {
    expect(donationPaise(25000, '75')).toBe(7500);
    expect(donationPaise(25000, '12.5')).toBe(1250);
  });

  it('turns a non-number into NaN, which is never valid', () => {
    expect(isValidDonation(donationPaise(25000, 'abc'))).toBe(false);
  });
});

describe('isValidDonation', () => {
  it('accepts ₹10 to ₹1,00,000', () => {
    expect(isValidDonation(1000)).toBe(true);
    expect(isValidDonation(10_000_000)).toBe(true);
  });

  it('refuses anything outside the range, or nothing at all', () => {
    expect(isValidDonation(999)).toBe(false);
    expect(isValidDonation(10_000_001)).toBe(false);
    expect(isValidDonation(null)).toBe(false);
  });
});

describe('donationRupees', () => {
  it('groups the Indian way', () => {
    expect(donationRupees(25000)).toBe('250');
    expect(donationRupees(10_000_000)).toBe('1,00,000');
  });
});

/** About's "places mapped so far" and the website's rebrand of its copy. */
describe('roughCount', () => {
  it('shows small numbers as they are', () => {
    expect(roughCount(7)).toBe('7');
    expect(roughCount(19)).toBe('19');
  });

  it('rounds down, never over', () => {
    expect(roughCount(47)).toBe('40+');
    expect(roughCount(50)).toBe('50');
    expect(roughCount(612)).toBe('600+');
    expect(roughCount(1234)).toBe('1200+');
  });
});

describe('brand', () => {
  it('rebrands the old name and fills the support address', () => {
    expect(brand('1Darjeeling is run by us. Write to {{email}}.')).toBe(
      'aangan is run by us. Write to aanganerp@gmail.com.'
    );
  });
});
