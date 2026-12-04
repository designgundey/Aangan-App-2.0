import type { StringKey } from '@/i18n';
import { PLACES } from '@/lib/nearPlaces';

/**
 * The rules behind Home's search and filter panel and the category lists, copied from the website
 * (frontend/src/components/BookingWidget.tsx, components/home/HomeFilterPanel.tsx, pages/Category.tsx)
 * so both answer a search the same way. Pure: no React, no network.
 */

/* ---------- Home: the search box's places ---------- */

/** The places the search box offers as you type (BookingWidget PLACES), with their other names. */
export const SEARCH_PLACES: { name: string; alt?: string[] }[] = [
  // Darjeeling and around
  { name: 'Darjeeling' },
  { name: 'Ghum', alt: ['Ghoom'] },
  { name: 'Tiger Hill' },
  { name: 'Mirik' },
  { name: 'Lamahatta' },
  { name: 'Takdah', alt: ['Tukdah'] },
  { name: 'Lepchajagat' },
  // Kurseong subdivision
  { name: 'Kurseong' },
  { name: "Eagle's Craig", alt: ['Eagles Crag', 'Eagle Crag', 'Durbin Dara', 'Viewpoint'] },
  { name: 'Dow Hill', alt: ['Deer Park', 'Victoria Boys School', 'Haunted Forest', 'Eco Park'] },
  { name: 'Makaibari Tea Estate', alt: ['Makaibari', 'Organic Tea Garden', 'Factory Tour', 'Tea Tasting'] },
  { name: 'Ambootia Tea Garden', alt: ['Ambootia', 'Shiva Temple', 'Ambootia Shiva Temple'] },
  { name: 'Netaji Museum', alt: ['Giddapahar', 'Subhas Chandra Bose', 'Subhash Chandra Bose', 'Netaji House'] },
  { name: 'Chimney Heritage Park', alt: ['Chimney', 'Colonial Chimney', 'Chimney Park'] },
  { name: 'Salamander Lake', alt: ['Bhanjyang', 'Namthing', 'Namthing Pokhari', 'Himalayan Black Salamander'] },
  { name: 'Sonada' },
  { name: 'Sittong', alt: ['Sitong', 'Orange Orchards', 'Orange Village'] },
  { name: 'Mungpoo', alt: ['Tagore', 'Rabindranath Tagore', 'Mongpu', 'Tagore House'] },
  // Kalimpong subdivision
  { name: 'Kalimpong' },
  { name: 'Deolo Hill', alt: ['Delo', 'Delo Hill', 'Teesta Valley', 'Paragliding', 'Kangchenjunga'] },
  { name: 'Durpin Hill', alt: ['Durbin', 'Durbin Hill', 'Durpin Dara', 'Zang Dhok Palri Phodang'] },
  { name: 'Zang Dhok Palri Phodang', alt: ['Durpin Monastery', 'Durbin Monastery', 'Tibetan Monastery', 'Nyingma'] },
  { name: 'Morgan House', alt: ['Colonial Mansion', 'WBTDC Heritage', 'Haunted House', 'Heritage Stay'] },
  { name: "Dr. Graham's Homes", alt: ['Graham Homes', 'Grahams Homes', 'Gothic Chapel', 'Dr Grahams Homes'] },
  { name: 'Pine View Nursery', alt: ['Cactus Nursery', 'Flower Nurseries', 'Orchid Houses', 'Succulents', 'Cactus'] },
  { name: 'Thongsa Gompa', alt: ['Bhutanese Monastery', 'Thongsa Monastery', 'Oldest Monastery'] },
  { name: 'Hanuman Tok', alt: ['Jelepla Viewpoint', 'Jelep La'] },
  { name: 'Jelepla Viewpoint', alt: ['Jelep La', 'Hanuman Tok'] },
  { name: 'Pedong', alt: ['Silk Route', 'Silk Route Gateway'] },
  { name: 'Teesta Bazaar', alt: ['Teesta', 'Teesta River', 'Teesta Rafting', 'Teesta Confluence'] },
];

/** Offered before anything is typed. */
export const POPULAR_PLACES = ['Darjeeling', 'Kalimpong', 'Kurseong', 'Mirik', 'Tiger Hill', 'Ghum'];

/** The place chips for what is typed: names or other names containing it; the popular ones when empty. */
export function placeMatches(term: string): string[] {
  const needle = term.trim().toLowerCase();
  if (!needle) return POPULAR_PLACES;
  return SEARCH_PLACES.filter((p) => p.name.toLowerCase().includes(needle) || (p.alt || []).some((a) => a.toLowerCase().includes(needle)))
    .map((p) => p.name);
}

/* ---------- Home: the filter panel ---------- */

/** The prototype's place list for "Pick a town" (data.js HUBS); also Suggest a place's places. */
export const HUBS = ['Darjeeling', 'Ghum', 'Kurseong', 'Kalimpong', 'Mirik', 'Sukhia Pokhri', 'Simana', 'Lepchajagat', 'Sikkim', 'Siliguri', 'Bagdogra', 'Sittong', 'Lamahatta', 'Takdah'];

/** Type choices, as the prototype's filterPanel lists them. */
export const PANEL_TYPES: { value: string; label: StringKey }[] = [
  { value: '', label: 'dxTEverything' },
  { value: 'homestay', label: 'dxTStays' },
  { value: 'driver', label: 'dxTCars' },
  { value: 'spot', label: 'dxTSpots' },
  { value: 'food', label: 'dxTFood' },
  { value: 'guide', label: 'dxTGuides' },
  { value: 'event', label: 'dxTEvents' },
  { value: 'nature', label: 'dxTNature' },
];

/** How far from the chosen place; 0 = any distance. */
export const PANEL_DISTANCES = [0, 5, 10, 25, 50];

/** 'food' is the prototype's Foods & Shops (cafes and shops together); 'nature' is biodiversity. */
export const typeMatches = (want: string, have: string) =>
  !want || have === want || (want === 'food' && (have === 'cafe' || have === 'shop')) || (want === 'nature' && have === 'biodiversity');

export type HomeFilters = { q: string; type: string; near: string; within: number; cheap: boolean };

/**
 * Where "Show N results" goes: the results list with these filters in its address, which the list
 * reads when it opens (the website's /search?q&type&near&within&sort). The app's list is
 * /category/<type>, `all` for every kind.
 */
export function homeFilterHref(f: HomeFilters): string {
  const p = new URLSearchParams();
  const q = f.q.trim();
  if (q) p.set('q', q);
  if (f.near) p.set('near', f.near);
  if (f.near && f.within) p.set('within', String(f.within));
  if (f.cheap) p.set('sort', 'price_asc');
  const qs = p.toString();
  return `/category/${f.type || 'all'}${qs ? `?${qs}` : ''}`;
}

/* ---------- category lists ---------- */

/** Kinds the home filter panel names differently from the API. */
const TYPE_ALIAS: Record<string, string> = { nature: 'biodiversity', stays: 'homestay', drivers: 'driver' };

/**
 * The list's kind from its address: `type` for the screen (the API's, or 'food'), and `apiType` to
 * ask the server for ('food' asks for every kind and keeps cafes and shops here). '' = every kind.
 */
export function resolveType(raw: string | undefined): { type: string; apiType: string | undefined } {
  const v = String(raw || 'all');
  const type = v === 'all' ? '' : TYPE_ALIAS[v] || v;
  return { type, apiType: type === 'food' || !type ? undefined : type };
}

/** A page of the plain list: 60 of one kind, 200 when every kind is listed. */
export const pageSizeFor = (apiType: string | undefined) => (apiType ? 60 : 200);

export const SORTS = new Set(['price_asc', 'price_desc', 'name_asc']);

const squash = (v: string) => v.toLowerCase().replace(/[^a-z]/g, '');
/** A place picked in the filter matches its other spellings too (Ghum / Ghoom). */
export function placeKeys(name: string): string[] {
  const n = squash(name);
  const hit = PLACES.find((p) => p.keys.some((k) => squash(k) === n));
  return hit ? hit.keys.map(squash) : [n];
}
export function atPlace(location: string | null | undefined, name: string): boolean {
  const keys = placeKeys(name);
  const at = squash(location || '');
  return keys.some((k) => at.includes(k));
}

/** A spot with an entry ticket ("₹30 per person") is paid even if its listed price is 0. */
export function freeEntry(it: { price?: unknown; extras?: Record<string, unknown> | null }): boolean {
  const fee = String(it.extras?.entry_fee || '').toLowerCase();
  if (/free|nil|no entry fee/.test(fee)) return true;
  if (/[1-9]/.test(fee)) return false;
  return !Number(it.price);
}

/** Car words by cab kind, from titles and the host's vehicle type. */
export const CAB_WORDS: Record<string, string[]> = {
  hatchback: ['hatchback', 'sedan', 'dzire', 'swift', 'etios', 'alto', 'wagon', 'amaze', 'aura'],
  suv: ['suv', 'innova', 'bolero', 'sumo', 'scorpio', 'jeep', 'xylo', 'ertiga', 'mountain'],
};

/** A spot's kind, read from its tags, for the kind chips above the list (prototype layout.js). */
const KINDS: [string, string[]][] = [
  ['viewpoint', ['viewpoint', 'sunrise', 'panoramic']],
  ['monastery', ['monastery', 'gompa', 'buddhist']],
  ['lake', ['lake']],
  ['waterfall', ['waterfall']],
  ['wild', ['wildlife', 'zoo', 'birdlife']],
  ['heritage', ['heritage', 'tea', 'museum', 'toy train']],
  ['park', ['park', 'garden']],
  ['village', ['village', 'hamlet']],
  ['temple', ['temple']],
  ['peak', ['peak', 'trek']],
  ['protected', ['flora', 'forest', 'sanctuary']],
];
export const KIND_LABEL: Record<string, StringKey> = {
  viewpoint: 'dxKpViewpoint', monastery: 'dxKpMonastery', lake: 'dxKpLake', waterfall: 'dxKpWaterfall', wild: 'dxKpWild',
  heritage: 'dxKpHeritage', park: 'dxKpPark', village: 'dxKpVillage', temple: 'dxKpTemple', peak: 'dxKpPeak',
  protected: 'dxKpProtected', attraction: 'dxKpAttraction',
};
export function kindOf(it: { tags?: unknown; type?: string }): string {
  const tags = (Array.isArray(it.tags) ? it.tags : []).map((x: unknown) => String(x).toLowerCase());
  return KINDS.find(([, keys]) => keys.some((k) => tags.includes(k)))?.[0] || (it.type === 'biodiversity' ? 'wild' : 'attraction');
}
/** The kind chips with how many of each, most first; none when everything is one kind. */
export function kindCounts(items: { tags?: unknown; type?: string }[]): { k: string; n: number }[] {
  const n: Record<string, number> = {};
  items.forEach((it) => {
    const k = kindOf(it);
    n[k] = (n[k] || 0) + 1;
  });
  const list = Object.keys(n).sort((a, b) => n[b] - n[a]).map((k) => ({ k, n: n[k] }));
  return list.length > 1 ? list : [];
}

/** Guests chips on homestays (1 = any). */
export const GUEST_STEPS = [1, 2, 4, 6, 8];
/** A homestay that cannot take the whole group is left out; one with no stated capacity stays. */
export const fitsGuests = (it: { max_guests?: unknown }, guests: number) =>
  guests <= 1 || !(Number(it.max_guests) > 0) || Number(it.max_guests) >= guests;
/** The guest count in an address: 1 when missing or nonsense, at most 99. */
export const readGuests = (raw: unknown) => Math.min(99, Math.max(1, parseInt(String(raw ?? ''), 10) || 1));

/** Home delivery is for cafes and shops only, and only while the team has it switched on. */
export const deliveryApplies = (type: string, deliveryOn: boolean) => deliveryOn && (type === 'cafe' || type === 'shop');
export const delivers = (it: { type?: string; extras?: Record<string, unknown> | null }) =>
  (it.type === 'cafe' || it.type === 'shop') && it.extras?.home_delivery === true;

/** A journey date that is today or later (YYYY-MM-DD), or ''. */
export function journeyDay(raw: unknown, today: string): string {
  const v = String(raw || '');
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= today ? v : '';
}

/** Places offered in Find a ride as you type; anything else can be typed too. */
export const RIDE_PLACES = ['Darjeeling', 'Ghum', 'Tiger Hill', 'Kurseong', 'Mirik', 'Kalimpong', 'Siliguri', 'NJP Station', 'Bagdogra Airport', 'Gangtok', 'Sittong', 'Lamahatta', 'Takdah', 'Lepchajagat', 'Sukhia Pokhri'];

/** The town hubs of the category filter's "Pick a town". */
export const REGION_HUBS = ['Darjeeling', 'Ghum', 'Kurseong', 'Kalimpong', 'Mirik', 'Siliguri', 'Bagdogra', 'Sittong', 'Lamahatta', 'Takdah', 'Lepchajagat'];
