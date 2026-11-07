import { breakupOf, BASE_PRICES, flowBreakup, rupees } from '../prices';

// Same rule as the server (backend lib/pricing.ts) and the website (frontend/src/lib/prices.ts).
describe('price breakup', () => {
  it('adds 18% GST and the 2% gateway fee to host plans', () => {
    expect(breakupOf(BASE_PRICES.provider_registration)).toMatchObject({ gst: 8982, platform_fee: 998, total: 59880 });
    expect(flowBreakup('provider_renewal').total).toBe(119880);
  });

  it('adds GST and the 2% platform fee to every payment: pass ₹14.40 then ₹118.80, booking fee ₹1.20', () => {
    expect(flowBreakup('platform_support')).toMatchObject({ base: 1200, gst: 216, platform_fee: 24, total: 1440 });
    expect(flowBreakup('platform_support_renewal').total).toBe(11880);
    expect(flowBreakup('booking_commission').total).toBe(120);
  });

  it('writes paise as rupees the Indian way', () => {
    expect(rupees(59880)).toBe('₹598.80');
    expect(rupees(49900)).toBe('₹499');
    expect(rupees(119880)).toBe('₹1,198.80');
    expect(rupees(12345600)).toBe('₹1,23,456');
    expect(rupees(118)).toBe('₹1.18');
  });
});
