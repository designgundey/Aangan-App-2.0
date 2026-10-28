/**
 * What a homestay costs for a stay, by the rule the website already uses.
 *
 * A homestay is priced per person per night: the figure a host enters is "₹ per head", and the
 * total is that rate times the guests times the nights (frontend/src/components/listing-detail/
 * ReserveSection.tsx). The app used to multiply by rooms instead, so the same listing was ₹3,600
 * on the app and ₹7,200 on the site for two guests over two nights. Rooms do not enter the price.
 *
 * A driver is priced by the day and never multiplies; the caller passes the flat fare through.
 * Nights and guests are floored at one: a stay is never zero nights, and a booking is never for
 * nobody.
 */
export function homestayTotal(rate: number, nights: number, guests: number): number {
  if (!Number.isFinite(rate) || rate <= 0) return 0;
  return rate * Math.max(1, Math.floor(guests) || 1) * Math.max(1, Math.floor(nights) || 1);
}

/**
 * The host's price for a booking as the server describes it (listing type, rate, guests, nights).
 * A homestay is per person per night; anything else, a driver included, is the flat rate. Used
 * wherever an amount is rebuilt from the server's copy, so the host's request inbox and a trip
 * restored after a reinstall show the same figure the guest was shown when they booked.
 */
export function bookingAmount(
  listingType: string | undefined,
  rate: number,
  guests: number,
  nights: number
): number {
  if (!Number.isFinite(rate) || rate <= 0) return 0;
  return listingType === 'homestay' ? homestayTotal(rate, nights, guests) : rate;
}

/** "2 guests · 3 nights", singular where it is one. */
export function guestsNightsLabel(
  guests: number,
  nights: number,
  words: { guest: string; guests: string; night: string; nights: string }
): string {
  const g = Math.max(1, Math.floor(guests) || 1);
  const n = Math.max(1, Math.floor(nights) || 1);
  return `${g} ${g === 1 ? words.guest : words.guests} · ${n} ${n === 1 ? words.night : words.nights}`;
}
