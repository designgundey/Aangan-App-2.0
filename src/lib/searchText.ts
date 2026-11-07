import type { SearchInterpretation } from '@/api/endpoints';

const TYPE_LABEL: Record<string, string> = {
  homestay: 'Homestays', driver: 'Drivers', guide: 'Guides', cafe: 'Cafes', shop: 'Local shops',
  spot: 'Spots', event: 'Events', biodiversity: 'Nature',
};

/**
 * What the search understood, as short phrases (the same as the website): the kind of place when
 * the words picked it, the budget, and the cheapest-first order.
 */
export function describeSearch(s: SearchInterpretation, fixedType?: string): string[] {
  const parts: string[] = [];
  if (s.type && s.type !== fixedType) parts.push(TYPE_LABEL[s.type] ?? s.type);
  if (s.max_price) parts.push(`under \u20b9${s.max_price.toLocaleString('en-IN')}`);
  if (s.cheapest_first) parts.push('cheapest first');
  return parts;
}
