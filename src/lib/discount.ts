/**
 * What a guest settles with the host once a referral voucher is taken off.
 *
 * Booking moves no money, so this only describes the figure the guest and host have agreed on;
 * the booking's own `amount` stays the host's undiscounted price. Whole rupees, rounded to the
 * nearest, and never below zero or above the price, whatever percentage comes off the wire.
 */
export function payableAmount(amount: number, discountPercent?: number | null): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const pct = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  return Math.round(amount - (amount * pct) / 100);
}
