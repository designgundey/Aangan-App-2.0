import { breakupOf, BASE_PRICES, flowBreakup, gstIncludedOf, hostPlanFlow, rupees } from '../prices';

// Same rule as the server (backend lib/pricing.ts) and the website (frontend/src/lib/prices.ts).
describe('price breakup', () => {
  it('charges ₹499 + 18% GST + 2% fee (₹598.80) a year for homestays and drivers, renewal the same', () => {
    expect(breakupOf(BASE_PRICES.provider_registration)).toMatchObject({ gst: 8982, platform_fee: 998, total: 59880 });
    expect(flowBreakup('provider_renewal').total).toBe(59880);
  });

  it('charges ₹99 + GST + fee (₹118.80) a year for cafes, shops and guides', () => {
    expect(flowBreakup('host_plan_small')).toMatchObject({ base: 9900, gst: 1782, platform_fee: 198, total: 11880 });
    for (const type of ['cafe', 'shop', 'guide']) expect(hostPlanFlow(type)).toBe('host_plan_small');
    for (const type of ['homestay', 'driver', undefined]) expect(hostPlanFlow(type)).toBe('provider_registration');
  });

  it('keeps the pass at exactly ₹1, then ₹12: GST included, no fee', () => {
    expect(flowBreakup('platform_support')).toEqual({ base: 85, gst: 15, platform_fee: 0, total: 100, gst_rate: 18, platform_fee_rate: 0, gst_included: true });
    expect(flowBreakup('platform_support_renewal')).toMatchObject({ base: 1017, gst: 183, total: 1200 });
    expect(gstIncludedOf(100).base + gstIncludedOf(100).gst).toBe(100);
  });

  it('adds GST and the 2% platform fee to the ₹1 booking fee: ₹1.20', () => {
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
