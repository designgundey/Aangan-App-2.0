import { useEffect, useState } from 'react';

import { api, isApiEnabled } from '@/api/client';

/**
 * What each payment costs: base + 18% GST + 2% platform fee (both on the base), in paise. The
 * server owns the numbers (GET /api/payments/prices, backend lib/pricing.ts); the fallback is the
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
export type PricedFlow = 'provider_registration' | 'provider_renewal' | 'platform_support' | 'booking_commission';

/** Base prices in paise: ₹499 first host year, ₹999 renewal, ₹12 pass, ₹1 booking fee. */
export const BASE_PRICES: Record<PricedFlow, number> = {
  provider_registration: 49_900,
  provider_renewal: 99_900,
  platform_support: 1_200,
  booking_commission: 100,
};

export function breakupOf(base: number, gstRate = 18, feeRate = 2): PriceBreakup {
  const gst = Math.round((base * gstRate) / 100);
  const fee = Math.round((base * feeRate) / 100);
  return { base, gst, platform_fee: fee, total: base + gst + fee, gst_rate: gstRate, platform_fee_rate: feeRate };
}

const FALLBACK = Object.fromEntries(
  Object.entries(BASE_PRICES).map(([k, v]) => [k, breakupOf(v)])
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
