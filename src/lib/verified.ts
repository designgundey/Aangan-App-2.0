/** Anything with a kind and the documents-checked flag: an API listing, a card's item. */
type Verifiable = { type?: string | null; provider_verified?: boolean | null };

/**
 * The aangan Verified badge: aangan has checked the host's ID and business documents. It is shown
 * for the people a traveller books and rides with: homestays, drivers and guides (the travel
 * agents). Cafés, shops, spots and events never carry it.
 */
export const VERIFIED_TYPES: readonly string[] = ['homestay', 'driver', 'guide'];

/** Whether this listing shows the aangan Verified badge. */
export function showsVerified(it: Verifiable): boolean {
  return !!it.provider_verified && VERIFIED_TYPES.includes(String(it.type));
}

/** Verified listings first, every other order kept as it was (a stable sort). */
export function verifiedFirst<T extends Verifiable>(items: T[]): T[] {
  return items
    .map((it, i) => ({ it, i, v: showsVerified(it) ? 0 : 1 }))
    .sort((a, b) => a.v - b.v || a.i - b.i)
    .map((x) => x.it);
}
