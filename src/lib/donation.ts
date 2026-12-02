/**
 * The donation amount, as the website's Donate page works it out (frontend/src/pages/Donate.tsx).
 *
 * Mirrors DONATION_MIN_PAISE / DONATION_MAX_PAISE in backend/src/config.ts. This copy only gives
 * immediate feedback: the server re-validates every amount on POST /api/payments/order.
 */
export const DONATION_MIN_PAISE = 1000; // ₹10
export const DONATION_MAX_PAISE = 10_000_000; // ₹1,00,000

/** The preset chips, in paise: ₹100, ₹250, ₹500, ₹1,000. ₹250 is chosen to start with. */
export const DONATION_PRESETS_PAISE = [10000, 25000, 50000, 100000];
export const DONATION_DEFAULT_PAISE = DONATION_PRESETS_PAISE[1];

/**
 * What would be charged. A custom entry always wins over a preset: it is the field the giver
 * touched last, and charging the preset instead would be wrong.
 */
export function donationPaise(selected: number | null, custom: string): number | null {
  const trimmed = custom.trim();
  if (trimmed === '') return selected;
  return Math.round(Number(trimmed) * 100);
}

export function isValidDonation(paise: number | null): paise is number {
  return (
    paise !== null &&
    Number.isFinite(paise) &&
    Number.isInteger(paise) &&
    paise >= DONATION_MIN_PAISE &&
    paise <= DONATION_MAX_PAISE
  );
}

/** ₹ figure without the sign, Indian grouping: 25000 → "250", 10000000 → "1,00,000". */
export function donationRupees(paise: number): string {
  return (paise / 100).toLocaleString('en-IN');
}
