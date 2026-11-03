import { breakupOf, BASE_PRICES, rupees } from '../prices';

// Same rule as the server (backend lib/pricing.ts) and the website (frontend/src/lib/prices.ts).
describe('price breakup', () => {
  it('adds 18% GST and the 2% platform fee to each base price', () => {
    expect(breakupOf(BASE_PRICES.provider_registration)).toMatchObject({ gst: 8982, platform_fee: 998, total: 59880 });
    expect(breakupOf(BASE_PRICES.provider_renewal).total).toBe(119880);
    expect(breakupOf(BASE_PRICES.platform_support).total).toBe(1440);
    expect(breakupOf(BASE_PRICES.booking_commission).total).toBe(120);
  });

  it('writes paise as rupees the Indian way', () => {
    expect(rupees(59880)).toBe('₹598.80');
    expect(rupees(49900)).toBe('₹499');
    expect(rupees(119880)).toBe('₹1,198.80');
    expect(rupees(12345600)).toBe('₹1,23,456');
    expect(rupees(120)).toBe('₹1.20');
  });
});
