import { useEffect, useState } from 'react';

import { api, isApiEnabled } from '@/api/client';

/**
 * What each payment costs, in paise: base + 18% GST, and on host plans also the 2% payment
 * gateway fee (both on the base). Traveller payments (the pass, the ₹1 booking fee) carry GST
 * only. The pass is ₹12 the first time and ₹99 every year after. The server owns the numbers (GET /api/payments/prices, backend lib/pricing.ts); the fallback is the
 * same rule, so the breakup still shows offline or on the bundled demo. Same as the website's
 * frontend/src/lib/prices.ts.
 */
export type PriceBreakup = {
  base: number;
  gst: number;
  platform_fee: number;
  total: number;
  gst_rate: number;
  platform_fee_rate: number;
};
export type PricedFlow =
  | 'provider_registration'
  | 'provider_renewal'
  | 'platform_support'
  | 'platform_support_renewal'
  | 'booking_commission';

/** Base prices in paise: ₹499 first host year, ₹999 renewal, ₹12 first pass, ₹99 pass after, ₹1 booking fee. */
export const BASE_PRICES: Record<PricedFlow, number> = {
  provider_registration: 49_900,
  provider_renewal: 99_900,
  platform_support: 1_200,
  platform_support_renewal: 9_900,
  booking_commission: 100,
};

/** The pass's usual yearly price, shown struck through next to the ₹12 first year. */
export const PASS_USUAL_BASE = BASE_PRICES.platform_support_renewal;

/** Travellers pay GST only; hosts also pay the 2% gateway fee. */
export const TRAVELLER_FLOWS: PricedFlow[] = ['platform_support', 'platform_support_renewal', 'booking_commission'];
export const feeRateFor = (flow: PricedFlow) => (TRAVELLER_FLOWS.includes(flow) ? 0 : 2);

/** The breakup the server charges for a flow. */
export const flowBreakup = (flow: PricedFlow) => breakupOf(BASE_PRICES[flow], 18, feeRateFor(flow));

export function breakupOf(base: number, gstRate = 18, feeRate = 2): PriceBreakup {
  const gst = Math.round((base * gstRate) / 100);
  const fee = Math.round((base * feeRate) / 100);
  return { base, gst, platform_fee: fee, total: base + gst + fee, gst_rate: gstRate, platform_fee_rate: feeRate };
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
 * The pass this person would buy: ₹12 if they have never held one, ₹99 if they have (the server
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
