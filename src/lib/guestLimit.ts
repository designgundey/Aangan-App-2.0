/**
 * How many people one booking of a listing can be for. The server sends it as `max_guests`
 * (backend lib/bookingRules.ts, maxGuestsFor) and refuses bookings over it. Servers older than
 * that field get the same rule worked out here: a driver's seats, otherwise the host's capacity,
 * with the server's defaults.
 */
export const DEFAULT_SEATS = 6;
export const DEFAULT_CAPACITY = 10;

function positiveInt(v: unknown): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function maxGuestsFor(listing: {
  type?: string;
  max_guests?: number;
  extras?: Record<string, unknown> | null;
}): number {
  const sent = positiveInt(listing.max_guests);
  if (sent) return sent;
  const extras = listing.extras ?? {};
  if (listing.type === 'driver') return positiveInt(extras.seats) ?? DEFAULT_SEATS;
  return positiveInt(extras.capacity) ?? DEFAULT_CAPACITY;
}
