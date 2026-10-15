import type { ListingDTO } from '@/api/types';

/**
 * Ranks the public catalogue for the interests chosen during onboarding.
 *
 * The API deliberately returns neutral catalogue order: interests are account data and must not
 * be sent to a public listing endpoint. Keeping this rule client-side also means the same feed
 * works for bundled content and for a live server.
 */
const INTEREST_SIGNALS: Record<string, { types: string[]; words: string[] }> = {
  nature: {
    types: ['biodiversity', 'spot'],
    words: ['nature', 'wildlife', 'bird', 'forest', 'flora', 'fauna', 'trail', 'river'],
  },
  food: {
    types: ['cafe'],
    words: ['food', 'cafe', 'café', 'tea', 'momo', 'thukpa', 'bakery', 'restaurant'],
  },
  treks: {
    types: ['spot', 'biodiversity'],
    words: ['trek', 'hike', 'sunrise', 'tiger hill', 'sandakhphu', 'trail', 'walk'],
  },
  culture: {
    types: ['event', 'spot'],
    words: ['culture', 'heritage', 'monastery', 'museum', 'toy train', 'festival', 'temple'],
  },
  photo: {
    types: ['spot', 'homestay'],
    words: ['view', 'sunrise', 'photo', 'photograph', 'tea garden', 'kanchenjunga', 'viewpoint'],
  },
  shopping: {
    types: ['shop'],
    words: ['shop', 'craft', 'wool', 'tea', 'souvenir', 'market', 'handmade'],
  },
};

/** The interest ids a listing speaks to, by its type and the words in its copy. */
export function itemInterests(item: ListingDTO): string[] {
  const text = `${item.title} ${item.description} ${(item.tags ?? []).join(' ')}`.toLowerCase();
  return Object.entries(INTEREST_SIGNALS)
    .filter(
      ([, signal]) =>
        signal.types.includes(item.type) || signal.words.some((word) => text.includes(word)),
    )
    .map(([id]) => id);
}

function score(item: ListingDTO, interests: string[], savedIds: ReadonlySet<string>): number {
  const text = `${item.title} ${item.description} ${(item.tags ?? []).join(' ')}`.toLowerCase();
  let total = savedIds.has(item.id) ? 1 : 0;

  for (const interest of interests) {
    const signal = INTEREST_SIGNALS[interest];
    if (!signal) continue;
    if (signal.types.includes(item.type)) total += 4;
    total += signal.words.reduce((points, word) => points + (text.includes(word) ? 2 : 0), 0);
  }

  // Interest relevance always wins. Popularity only provides a stable, useful tie-breaker.
  return total * 1000 + (item.rating ?? 0) * 10 + Math.min(item.review_count ?? 0, 9);
}

/**
 * A stable personalised order. With no interests the backend/catalogue order is preserved,
 * which avoids presenting an arbitrary feed as personalised before onboarding is complete.
 */
export function rankRecommendations(
  items: ListingDTO[],
  interests: string[] | null | undefined,
  savedIds: string[] = [],
): ListingDTO[] {
  const chosen = interests?.filter((id) => INTEREST_SIGNALS[id]) ?? [];
  if (chosen.length === 0) return items;

  const saved = new Set(savedIds);
  return items
    .map((item, index) => ({ item, index, score: score(item, chosen, saved) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item);
}
