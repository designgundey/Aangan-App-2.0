import { breakupOf, BASE_PRICES, flowBreakup, gstIncludedOf, hostPlanFlow, isFreeHostType, rupees } from '../prices';

// Same rule as the server (backend lib/pricing.ts) and the website (frontend/src/lib/prices.ts).
describe('price breakup', () => {
  it('charges ₹499 + 18% GST (₹588.82) a year for homestays, drivers and guides, renewal the same', () => {
    expect(breakupOf(BASE_PRICES.provider_registration)).toMatchObject({ gst: 8982, platform_fee: 0, total: 58882 });
    expect(flowBreakup('provider_renewal').total).toBe(58882);
  });

  it('prices one listing\'s year (listing_plan / listing_renewal) the same as the host plan', () => {
    expect(flowBreakup('listing_plan')).toMatchObject({ base: 49900, gst: 8982, platform_fee: 0, total: 58882 });
    expect(flowBreakup('listing_renewal').total).toBe(58882);
  });

  it('charges ₹99 + GST (₹116.82) a year for cafes; local shops list free', () => {
    expect(flowBreakup('host_plan_small')).toMatchObject({ base: 9900, gst: 1782, platform_fee: 0, total: 11682 });
    expect(hostPlanFlow('cafe')).toBe('host_plan_small');
    for (const type of ['homestay', 'driver', 'guide', undefined]) expect(hostPlanFlow(type)).toBe('provider_registration');
    expect(isFreeHostType('shop')).toBe(true);
    expect(isFreeHostType('cafe')).toBe(false);
  });

  it('keeps the pass at exactly ₹1, then ₹12: GST included, no fee', () => {
    expect(flowBreakup('platform_support')).toEqual({ base: 85, gst: 15, platform_fee: 0, total: 100, gst_rate: 18, platform_fee_rate: 0, gst_included: true });
    expect(flowBreakup('platform_support_renewal')).toMatchObject({ base: 1017, gst: 183, total: 1200 });
    expect(gstIncludedOf(100).base + gstIncludedOf(100).gst).toBe(100);
  });

  it('keeps the booking fee at exactly ₹1: GST included, nothing added', () => {
    expect(flowBreakup('booking_commission')).toEqual({ base: 85, gst: 15, platform_fee: 0, total: 100, gst_rate: 18, platform_fee_rate: 0, gst_included: true });
  });

  it('writes paise as rupees the Indian way', () => {
    expect(rupees(59880)).toBe('₹598.80');
    expect(rupees(49900)).toBe('₹499');
    expect(rupees(119880)).toBe('₹1,198.80');
    expect(rupees(12345600)).toBe('₹1,23,456');
    expect(rupees(118)).toBe('₹1.18');
  });
});
