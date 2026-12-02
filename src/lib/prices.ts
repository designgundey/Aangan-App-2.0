import { useEffect, useState } from 'react';

import { api, isApiEnabled } from '@/api/client';

/**
 * What each payment costs, in paise (pricing cards, 2026-11-08):
 *   - Host plan, every year and per listing (2026-11-25): ₹499 for homestays, drivers and guides,
 *     ₹99 for cafes, each + 18% GST (₹588.82 / ₹116.82); local shops list free. There is no
 *     platform fee (removed 2026-11-23).
 *   - aangan pass: ₹1 for the first year, then ₹12 a year. GST is already in that price and there
 *     is no fee, so the traveller pays exactly ₹1 or ₹12.
 *   - Booking fee (no pass): ₹1, GST included (2026-11-25), like the pass.
 * The server owns the numbers (GET /api/payments/prices, backend lib/pricing.ts); the fallback is
 * the same rule, so the breakup still shows offline or on the bundled demo. Same as the website's
 * frontend/src/lib/prices.ts.
 */
export type PriceBreakup = {
  base: number;
  gst: number;
  platform_fee: number;
  total: number;
  gst_rate: number;
  platform_fee_rate: number;
  /** The price already includes the GST: nothing is added on top (the pass). */
  gst_included?: boolean;
};
export type PricedFlow =
  | 'provider_registration'
  | 'provider_renewal'
  | 'listing_plan'
  | 'listing_renewal'
  | 'host_plan_small'
  | 'platform_support'
  | 'platform_support_renewal'
  | 'booking_commission';

/** Base prices in paise: ₹499 host year, ₹99 small host year, ₹1 first pass, ₹12 pass after, ₹1 booking fee. */
export const BASE_PRICES: Record<PricedFlow, number> = {
  provider_registration: 49_900,
  provider_renewal: 49_900,
  // One listing's year (first or renewal); a cafe listing pays the host_plan_small price.
  listing_plan: 49_900,
  listing_renewal: 49_900,
  host_plan_small: 9_900,
  platform_support: 100,
  platform_support_renewal: 1_200,
  booking_commission: 100,
};

/** Prices that already include GST and carry no fee: the pass. */
export const GST_INCLUDED_FLOWS: PricedFlow[] = ['platform_support', 'platform_support_renewal', 'booking_commission'];

/** Cafes pay the ₹99 plan; homestays, drivers and guides the ₹499 one; local shops list free. */
const SMALL_HOST_TYPES = ['cafe'];
export const isSmallHostType = (type?: string | null) => !!type && SMALL_HOST_TYPES.includes(type);
const FREE_HOST_TYPES = ['shop'];
export const isFreeHostType = (type?: string | null) => !!type && FREE_HOST_TYPES.includes(type);
export const hostPlanFlow = (type?: string | null): PricedFlow =>
  isSmallHostType(type) ? 'host_plan_small' : 'provider_registration';

/** The breakup the server charges for a flow. */
export const flowBreakup = (flow: PricedFlow) =>
  GST_INCLUDED_FLOWS.includes(flow) ? gstIncludedOf(BASE_PRICES[flow]) : breakupOf(BASE_PRICES[flow]);

export function breakupOf(base: number, gstRate = 18, feeRate = 0): PriceBreakup {
  const gst = Math.round((base * gstRate) / 100);
  const fee = Math.round((base * feeRate) / 100);
  return { base, gst, platform_fee: fee, total: base + gst + fee, gst_rate: gstRate, platform_fee_rate: feeRate };
}

/** A price with the GST inside it: ₹1 is ₹0.85 + ₹0.15 GST. */
export function gstIncludedOf(total: number, gstRate = 18): PriceBreakup {
  const gst = Math.round((total * gstRate) / (100 + gstRate));
  return { base: total - gst, gst, platform_fee: 0, total, gst_rate: gstRate, platform_fee_rate: 0, gst_included: true };
}

const FALLBACK = Object.fromEntries(
  (Object.keys(BASE_PRICES) as PricedFlow[]).map((k) => [k, flowBreakup(k)])
) as Record<PricedFlow, PriceBreakup>;

let cache: Record<PricedFlow, PriceBreakup> | null = null;
let pending: Promise<Record<PricedFlow, PriceBreakup>> | null = null;

function loadPrices(): Promise<Record<PricedFlow, PriceBreakup>> {
  if (cache) return Promise.resolve(cache);
  if (!isApiEnabled()) return Promise.resolve(FALLBACK);
  if (!pending) {
    pending = api
      .get<{ prices?: Partial<Record<PricedFlow, PriceBreakup>> }>('/api/payments/prices')
      .then((res) => (cache = { ...FALLBACK, ...(res.prices ?? {}) }))
      .catch(() => FALLBACK)
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}

/** The breakup of one payment: the rule straight away, the server's figures once loaded. */
export function usePrice(flow: PricedFlow): PriceBreakup {
  const [prices, setPrices] = useState(cache ?? FALLBACK);
  useEffect(() => {
    let live = true;
    void loadPrices().then((p) => {
      if (live) setPrices(p);
    });
    return () => {
      live = false;
    };
  }, []);
  return prices[flow];
}

/**
 * A host's yearly plan, by business type. The first year and each renewal cost the same. A shop
 * lists free on the server; the sign-up card still quotes it the small price, as it did before.
 */
export function useHostPlanPrice(type?: string | null): PriceBreakup {
  const full = usePrice('provider_registration');
  const small = usePrice('host_plan_small');
  return isSmallHostType(type) || isFreeHostType(type) ? small : full;
}

/**
 * The pass this person would buy: ₹1 if they have never held one, ₹12 if they have (the server
 * makes the same choice when it creates the order).
 */
export function usePassPrice(supportExpiresAt: string | null | undefined): PriceBreakup {
  const first = usePrice('platform_support');
  const renewal = usePrice('platform_support_renewal');
  return supportExpiresAt ? renewal : first;
}

/** 59880 → "₹598.80", 49900 → "₹499", 119880 → "₹1,198.80". */
export function rupees(paise: number): string {
  const whole = paise % 100 === 0;
  const value = paise / 100;
  const [int, dec] = (whole ? String(Math.round(value)) : value.toFixed(2)).split('.');
  // Indian grouping: 1,23,456.
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `₹${rest ? `${rest},${last3}` : last3}${dec ? `.${dec}` : ''}`;
}
