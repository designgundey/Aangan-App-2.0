import type { ListingDTO } from '@/api/types';
import { ALL_PLACES } from '@/lib/discoveryFilters';

/**
 * Sample listings for running the app with no backend (EXPO_PUBLIC_API_URL unset): copied from the
 * backend's own test data, 1darjeelingvv1 backend/src/seed_data.ts (SEED_LISTINGS + DEMO_BUSINESSES),
 * photos included as their hosted URLs. The API functions in src/api answer from here only when no
 * server is configured, so search, Home and listing pages can be tried locally. Never shown against
 * a real server. Ratings are left at zero rather than invented.
 */

type Seed = { title: string; type: string; description: string; location: string; price: number; image: string; tags: string[]; extras?: Record<string, unknown> };

const TEA_PLANTATION = 'https://images.pexels.com/photos/103875/pexels-photo-103875.jpeg';
const RED_PANDA = 'https://images.unsplash.com/photo-1542880941-1abfea46bba6';
const CDN = 'https://res.cloudinary.com/drgb8w8ak/image/upload';

const SEEDS: Seed[] = [
  // Spots
  { title: 'Tiger Hill Sunrise', type: 'spot', description: 'Iconic sunrise viewpoint over Kanchenjunga. Best visited before dawn.', location: 'Tiger Hill, Darjeeling', price: 0, image: `${CDN}/v1784109903/tigerhill_mcmhxp.webp`, tags: ['sunrise', 'viewpoint', 'iconic'] },
  { title: 'Batasia Loop & War Memorial', type: 'spot', description: 'A scenic railway spiral surrounded by manicured gardens with a Gorkha war memorial.', location: 'Ghum, Darjeeling', price: 0, image: `${CDN}/v1784110354/batasia_loop_mgqcdr.webp`, tags: ['heritage', 'toy train', 'garden'] },
  { title: 'Happy Valley Tea Estate', type: 'spot', description: 'Second-oldest tea estate in Darjeeling. Tours & tastings available.', location: 'Happy Valley, Darjeeling', price: 200, image: TEA_PLANTATION, tags: ['tea', 'heritage', 'tour'] },
  { title: 'Padmaja Naidu Himalayan Zoological Park', type: 'spot', description: 'High-altitude zoo home to red pandas, snow leopards and Tibetan wolves.', location: 'Jawahar Parbat, Darjeeling', price: 150, image: `${CDN}/v1784110479/zoo_pkf7ix.webp`, tags: ['wildlife', 'family', 'conservation'] },
  { title: 'Ghum Monastery (Yiga Choeling)', type: 'spot', description: 'Oldest Tibetan Buddhist monastery in the region, dating to 1850.', location: 'Ghum, Darjeeling', price: 0, image: `${CDN}/v1784110823/ghum_t1g6qm.webp`, tags: ['monastery', 'heritage'] },
  { title: 'Mirik Lake (Sumendu Lake)', type: 'spot', description: 'Natural lake surrounded by tea gardens and pine forests, with an arched rainbow bridge and boating.', location: 'Mirik, Darjeeling', price: 0, image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb', tags: ['lake', 'boating', 'pine forest', 'nature'] },
  // Two more places so Home's 3 x 3 Offbeat grid fills offline (photos reused from this list).
  { title: 'Japanese Peace Pagoda', type: 'spot', description: 'White stupa on Jalapahar hill with golden Buddha statues and quiet views over the town.', location: 'Jalapahar, Darjeeling', price: 0, image: `${CDN}/v1784110823/ghum_t1g6qm.webp`, tags: ['peace', 'viewpoint', 'buddhist'] },
  { title: 'Rock Garden (Barbotey)', type: 'spot', description: 'Terraced gardens and a waterfall cut into the hillside below the Hill Cart Road.', location: 'Barbotey, Darjeeling', price: 50, image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b', tags: ['waterfall', 'garden', 'picnic'] },
  { title: 'Simana Border Viewpoint', type: 'spot', description: "Indo-Nepal border ridge offering sweeping 360-degree views of Nepal's mountain slopes and valley towns.", location: 'Simana, Indo-Nepal Border', price: 0, image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b', tags: ['viewpoint', 'indo-nepal-border', 'panoramic'] },
  // Events
  { title: 'Darjeeling Carnival', type: 'event', description: 'Annual celebration of Gorkha culture with music, dance and food stalls.', location: 'Chowrasta Mall Road', price: 0, image: `${CDN}/v1784112327/meloteafest_hxp4my.webp`, tags: ['festival', 'music', 'gorkha'], extras: { month: 'November' } },
  { title: 'Losar - Tibetan New Year', type: 'event', description: 'Traditional Tibetan New Year celebrations at local monasteries.', location: 'Ghum Monastery', price: 0, image: `${CDN}/v1784112327/losar_omcdmh.webp`, tags: ['tibetan', 'spiritual'], extras: { month: 'February/March' } },
  { title: 'Tihar / Deepawali Festival', type: 'event', description: 'Five-day festival of lights with Deusi-Bhailo song traditions.', location: 'Across Darjeeling', price: 0, image: `${CDN}/v1784112327/dasai_gy8yoo.webp`, tags: ['festival', 'lights'], extras: { month: 'October/November' } },
  { title: 'Teesta Rangeet Tourism Festival', type: 'event', description: 'Cultural showcase of the hills: folk dance, adventure and food.', location: 'Darjeeling & Sikkim', price: 0, image: `${CDN}/v1784195367/carnival_xc1av7.webp`, tags: ['cultural', 'adventure'], extras: { month: 'December' } },
  // Five more so Home's 3 x 3 Celebrate grid fills offline (photos reused from this list).
  { title: 'Dashain', type: 'event', description: 'The hills’ biggest festival: tika, kites and swings, and families coming home.', location: 'Across Darjeeling', price: 0, image: `${CDN}/v1784112327/dasai_gy8yoo.webp`, tags: ['festival', 'family'], extras: { month: 'September/October' } },
  { title: 'Buddha Jayanti', type: 'event', description: 'Processions, butter lamps and prayers at the monasteries on the Buddha’s birthday.', location: 'Ghum & Darjeeling monasteries', price: 0, image: `${CDN}/v1784112327/losar_omcdmh.webp`, tags: ['buddhist', 'spiritual'], extras: { month: 'May' } },
  { title: 'Maghe Sankranti', type: 'event', description: 'Midwinter feast of sel roti, yam and sweets, with fairs along the rivers.', location: 'Across the hills', price: 0, image: `${CDN}/v1784195367/carnival_xc1av7.webp`, tags: ['harvest', 'food'], extras: { month: 'January' } },
  { title: 'Darjeeling Tea Festival', type: 'event', description: 'Tastings, garden walks and music celebrating the first flush.', location: 'Tea estates, Darjeeling', price: 0, image: `${CDN}/v1784112327/meloteafest_hxp4my.webp`, tags: ['tea', 'music'], extras: { month: 'March/April' } },
  { title: 'Christmas on the Mall', type: 'event', description: 'Carols, lights and plum cake along Chowrasta and the old churches.', location: 'Chowrasta, Darjeeling', price: 0, image: `${CDN}/v1784112327/meloteafest_hxp4my.webp`, tags: ['winter', 'lights'], extras: { month: 'December' } },
  // June, July and August, so every month on Home's festival timeline has one.
  { title: 'Saga Dawa', type: 'event', description: 'The holiest Buddhist month: butter lamps, prayer-wheel walks and processions round the monasteries.', location: 'Ghum & Darjeeling monasteries', price: 0, image: `${CDN}/v1784112327/losar_omcdmh.webp`, tags: ['buddhist', 'spiritual'], extras: { month: 'June' } },
  { title: 'Drukpa Tsheshi', type: 'event', description: 'The Buddha\u2019s first teaching, marked with prayers, masked dances and offerings at the gompas.', location: 'Monasteries across the hills', price: 0, image: `${CDN}/v1784112327/losar_omcdmh.webp`, tags: ['buddhist', 'monastery'], extras: { month: 'July' } },
  { title: 'Tendong Lho Rum Faat', type: 'event', description: 'The Lepcha people\u2019s prayer to Mount Tendong, with folk songs, archery and food stalls.', location: 'Kalimpong & Darjeeling', price: 0, image: `${CDN}/v1784195367/carnival_xc1av7.webp`, tags: ['lepcha', 'cultural'], extras: { month: 'August' } },
  // Biodiversity
  { title: 'Red Panda', type: 'biodiversity', description: "Darjeeling's state animal. Elusive and endangered, spotted in Singalila NP.", location: 'Singalila National Park', price: 0, image: RED_PANDA, tags: ['endangered', 'state-animal'] },
  { title: 'Himalayan Salamander', type: 'biodiversity', description: 'Rare amphibian found only in the eastern Himalayas.', location: 'Namthing Pokhri', price: 0, image: `${CDN}/v1784195367/himalayansalamander_extbzc.webp`, tags: ['endemic', 'amphibian'] },
  { title: 'Rhododendron Forests', type: 'biodiversity', description: '36+ species of rhododendron bloom across the hills every spring.', location: 'Singalila & Senchal', price: 0, image: `${CDN}/v1784195367/rhododendron_d3mvjk.webp`, tags: ['flora', 'spring'] },
  { title: 'Satyr Tragopan Pheasant', type: 'biodiversity', description: 'A vulnerable pheasant with stunning red plumage native to these forests.', location: 'Senchal Wildlife Sanctuary', price: 0, image: `${CDN}/v1784195366/Satyrtragopanpheasant_g7fyxn.webp`, tags: ['birdlife', 'vulnerable'] },
  // Homestays
  { title: 'Mist & Pine Homestay', type: 'homestay', description: 'Cozy family-run stay overlooking pine forests. Traditional Nepali meals included.', location: 'Lebong, Darjeeling', price: 1800, image: `${CDN}/v1784118976/mistpine_qc0xlt.webp`, tags: ['family', 'meals-included', 'forest'] },
  { title: 'Kanchenjunga View Retreat', type: 'homestay', description: 'Wake up to unobstructed mountain views. Warm rooms with wooden interiors.', location: 'Sonada, Darjeeling', price: 2400, image: `${CDN}/v1784118977/kanchenjungaview_ljomty.webp`, tags: ['mountain-view', 'peaceful'] },
  { title: 'Teahouse by the Garden', type: 'homestay', description: 'Stay inside a working tea estate. Sunrise tea tastings on the balcony.', location: 'Happy Valley, Darjeeling', price: 3200, image: `${CDN}/v1784118979/teahouse_yybhxk.webp`, tags: ['tea-estate', 'experience'] },
  { title: 'Prayer Flag Cottage', type: 'homestay', description: 'Two-bedroom cottage decorated with local textiles and prayer flags. Great for groups.', location: 'Ghum, Darjeeling', price: 2100, image: `${CDN}/v1784118976/prayerflag_jx34w5.webp`, tags: ['group', 'cultural'] },
  // Drivers
  { title: 'Tenzing - Local Taxi Driver', type: 'driver', description: 'Experienced local driver for full-day sightseeing. Speaks English, Nepali, Hindi, Bengali.', location: 'Darjeeling Town', price: 2500, image: `${CDN}/v1784115417/tenzing_ttsbl8.webp`, tags: ['sightseeing', 'multi-lingual', 'full-day'] },
  { title: 'Karma - Sumo/SUV Driver', type: 'driver', description: 'Reliable Sumo for larger groups & long-distance trips to Gangtok, Kalimpong.', location: 'Chowk Bazaar, Darjeeling', price: 3500, image: `${CDN}/v1784115417/karma_lyol4t.webp`, tags: ['group', 'long-distance'] },
  { title: 'Prakash - Airport/NJP Transfer', type: 'driver', description: 'Punctual pickup from Bagdogra & NJP. Bottled water and clean sedan.', location: 'Darjeeling', price: 3200, image: `${CDN}/v1784115416/prakash_vmpj0x.webp`, tags: ['transfer', 'airport'] },
  // Shops
  { title: 'Nathmulls Tea House', type: 'shop', description: 'Legendary tea shop with the finest first-flush Darjeeling teas since 1931.', location: 'Laden La Road, Darjeeling', price: 400, image: `${CDN}/v1784201627/nathmulls_kecous.webp`, tags: ['tea', 'gifts', 'heritage'] },
  { title: 'Hayden Hall Craft Store', type: 'shop', description: "Handwoven shawls and crafts made by local women's cooperatives.", location: 'Laden La Road, Darjeeling', price: 800, image: `${CDN}/v1784201631/hayden_ianxfd.webp`, tags: ['crafts', 'handwoven', 'cooperative'] },
  { title: 'Gorkhey Haat', type: 'shop', description: 'Weekly open-air Gorkha haat: momos, sel roti, sekuwa, crafts and organic produce.', location: 'Chauk Bazar, Darjeeling', price: 100, image: 'https://miro.medium.com/v2/resize:fit:1100/format:webp/1*3FXYRuN6fc-JOVbhIDrJ2g.jpeg', tags: ['haat', 'street-food', 'gorkha', 'organic'], extras: { amenities: ['Culinary Offerings', 'Organic Products', 'Traditional Food', 'Cultural Artifacts', 'Beverages'], no_reserve: true } },
  // Cafes
  { title: "Sonam's Kitchen", type: 'cafe', description: 'Breakfast institution loved by locals & travellers. Try the pancakes.', location: 'Dr. Zakir Hussain Road, Darjeeling', price: 300, image: `${CDN}/v1784111263/sonamkitchen_tkkacn.webp`, tags: ['breakfast', 'cozy'] },
  { title: "Glenary's Bakery & Cafe", type: 'cafe', description: 'Heritage colonial-era bakery. Fresh pastries and hearty meals.', location: 'Nehru Road, Darjeeling', price: 500, image: `${CDN}/v1784111263/glenarys_fmy1k3.webp`, tags: ['bakery', 'heritage'] },
  { title: "Keventer's Rooftop", type: 'cafe', description: 'Iconic rooftop breakfast spot since 1911.', location: 'Nehru Road, Darjeeling', price: 450, image: `${CDN}/v1784111263/keventers_zwibyf.webp`, tags: ['breakfast', 'iconic'] },
];

/** Sample hosts shown as aangan Verified (preview only; real badges come from the server). */
const SAMPLE_VERIFIED = new Set(['Kanchenjunga View Retreat', 'Prayer Flag Cottage', 'Karma - Sumo/SUV Driver', 'Prakash - Airport/NJP Transfer']);

/** Rough centres of the sample homestays' areas, so the preview shows their map (real listings have their own pins). */
const SAMPLE_AREA_PINS: Record<string, [number, number]> = {
  Lebong: [27.058, 88.276],
  Sonada: [26.962, 88.271],
  'Happy Valley': [27.053, 88.258],
  Ghum: [27.008, 88.252],
};
const samplePin = (type: string, location: string): [number, number] | null => {
  if (type !== 'homestay') return null;
  const key = Object.keys(SAMPLE_AREA_PINS).find((k) => location.startsWith(k));
  return key ? SAMPLE_AREA_PINS[key] : null;
};

/** Preview only: sample homestays get a few photos (their own first) and two rooms, so the photo carousel and the rooms section can be seen. */
const SAMPLE_STAY_PHOTOS = [
  `${CDN}/v1784118976/mistpine_qc0xlt.webp`,
  `${CDN}/v1784118977/kanchenjungaview_ljomty.webp`,
  `${CDN}/v1784118979/teahouse_yybhxk.webp`,
  `${CDN}/v1784118976/prayerflag_jx34w5.webp`,
  `${CDN}/v1784109903/tigerhill_mcmhxp.webp`,
];
function sampleStayExtras(s: Seed): Record<string, unknown> {
  const images = [s.image, ...SAMPLE_STAY_PHOTOS.filter((u) => u !== s.image)];
  return {
    ...s.extras,
    images,
    rooms: [
      { name: 'Mountain view double', price: s.price, occ: 2, bed: 'Double bed', bath: 'Attached bathroom', food: 'Breakfast included', photo: images[0], photos: [images[0], images[1]], available: true },
      { name: 'Family room', price: s.price + 1200, occ: 4, extra_beds: 1, extra_bed_price: 500, bed: 'Two double beds', bath: 'Attached bathroom', food: 'Breakfast included', photo: images[2], photos: [images[2], images[3]], available: true },
    ],
  };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const SAMPLE_LISTINGS: ListingDTO[] = SEEDS.map((s) => ({
  id: `sample-${slug(s.title)}`,
  title: s.title,
  type: s.type,
  description: s.description,
  location: s.location,
  latitude: samplePin(s.type, s.location)?.[0] ?? null,
  longitude: samplePin(s.type, s.location)?.[1] ?? null,
  price: s.price,
  image: s.image,
  tags: s.tags,
  provider_id: 'sample',
  extras: s.type === 'homestay' ? sampleStayExtras(s) : s.extras ?? {},
  created_at: '2026-01-01T00:00:00.000Z',
  rating: 0,
  review_count: 0,
  // The offline preview marks a few hosts as checked so the aangan Verified badge and its order can be seen.
  provider_verified: SAMPLE_VERIFIED.has(s.title),
}));

/** Every word of the search must appear somewhere in the listing (title, place, text, tags or kind). */
function matches(it: ListingDTO, q: string): boolean {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = [it.title, it.location, it.description, it.type, ...it.tags].join(' ').toLowerCase();
  // A word may be another spelling of a known place ("ghoom" for Ghum): any of its names matches.
  return words.every((w) => hay.includes(w) || placeNames(w).some((n) => hay.includes(n)));
}

/** Every name of the known places a word is one of the names of (lower case), for other spellings. */
function placeNames(word: string): string[] {
  const out: string[] = [];
  for (const p of ALL_PLACES) {
    const names = [p.name, ...p.alt].map((n) => n.toLowerCase());
    if (names.some((n) => n === word || n.replace(/\s+/g, '') === word)) out.push(...names);
  }
  return out;
}

export function sampleListings({ type, q, limit }: { type?: string; q?: string; limit?: number } = {}): ListingDTO[] {
  const list = SAMPLE_LISTINGS.filter((it) => (!type || type === 'all' || it.type === type) && matches(it, q ?? ''));
  return limit ? list.slice(0, limit) : list;
}

export const sampleListing = (id: string) => SAMPLE_LISTINGS.find((it) => it.id === id);
