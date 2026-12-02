/**
 * Which listing a Documents checklist item ("Add a description", "Add at least one photo", "Set a
 * starting price") is fixed in. On the website these items sit on each listing's own edit page,
 * so the fix opens that listing; the app shows them on the Documents screen, so it opens the first
 * listing still missing that part (the server counts the item done once any listing has it), or
 * the first listing when none is plainly missing it. Null when there is no listing to open.
 */
export type FixPart = 'description' | 'photos' | 'price';

type ListingLike = { id?: string; description?: string | null; image?: string | null; images?: unknown; price?: number | null };

/** The section of the listing editor each item opens (the website's PART_ON_LISTING). */
export const FIX_SECTION: Record<FixPart, string> = { description: 'details', photos: 'photos', price: 'prices' };

export const isFixPart = (key: string): key is FixPart => key === 'description' || key === 'photos' || key === 'price';

function lacks(part: FixPart, l: ListingLike): boolean {
  if (part === 'description') return (l.description ?? '').trim().length < 20;
  if (part === 'photos') return !l.image && !(Array.isArray(l.images) && l.images.length > 0);
  return !(Number(l.price) > 0);
}

export function fixListingId(part: FixPart, listings: ListingLike[]): string | null {
  const withId = listings.filter((l): l is ListingLike & { id: string } => !!l.id);
  if (!withId.length) return null;
  return (withId.find((l) => lacks(part, l)) ?? withId[0]).id;
}
