/**
 * Seed content for the prototype. Every field here maps to something visible in
 * the design handoff. Replace this module with API calls when the backend lands
 * - nothing else in the app reads content from anywhere but `@/data/content`.
 */

/** Amenity ids are shared between a stay's facts and the results filters. */
export const AMENITIES = [
  { id: 'meals', label: 'Meals included', icon: '🍽' },
  { id: 'view', label: 'Mountain view', icon: '🏔' },
  { id: 'wifi', label: 'Wi-Fi', icon: '📶' },
  { id: 'pickup', label: 'NJP pickup', icon: '🚕' },
  { id: 'bonfire', label: 'Bonfire', icon: '🔥' },
  { id: 'pets', label: 'Pet friendly', icon: '🐕' },
  { id: 'cafe', label: 'Café on site', icon: '☕' },
  { id: 'desk', label: 'Work desk', icon: '💻' },
  { id: 'parking', label: 'Free parking', icon: '🅿️' },
  { id: 'heater', label: 'Room heater', icon: '🌡' },
] as const;

export type AmenityId = (typeof AMENITIES)[number]['id'];

export type PropertyType = 'homestay' | 'hostel' | 'boutique';

/**
 * A bookable rate. Modelled the way an OTA does it: the same room can be sold
 * on several rate plans that differ by what's included and how forgiving the
 * cancellation is, and the cheapest one is what the search results advertise.
 */
export type Stay = {
  id: string;
  name: string;
  shortName: string;
  area: string;
  blurb: string;
  hostName: string;
  hostFirstName: string;
  hostMonogram: string;
  hostMeta: string;
  rating: number;
  reviews: number;
  pricePerNight: number;
  priceUnit: 'night' | 'bed';
  chips: string[];
  listChips: string[];
  photoLabel: string;
  heroLabel: string;
  photoCount: number;
  description: string;
  badge?: string;
  rooms: string;
  featured?: boolean;
  /** ── booking model ─────────────────────────────────────────────────── */
  propertyType: PropertyType;
  amenities: AmenityId[];
  /** Distance from Mall Road in km - the "distance from centre" sort. */
  distanceKm: number;
  /** Remote photo URL when the stay came from the backend. */
  photo?: string;
  /**
   * The host's public number, straight off `provider_phone`. Null on seed stays and on any
   * listing whose provider row carries no contact line - the UI offers no call button rather
   * than a dead one.
   */
  providerPhone?: string | null;
  /** The listing's map pin, so directions go to the property and not to a name search. */
  latitude?: number | null;
  longitude?: number | null;
  /** The host confirmed the pin with a Google Maps link (set only by the server). */
  locationVerified?: boolean;
  /** The backend's own `type` discriminator, kept for the booking payload. */
  listingType?: string;
  /** Most guests one booking can be for; the server refuses more. */
  maxGuests?: number;
  /** ── what the detail screen shows, as the website does (backend stays only) ── */
  /** Every tag, not just the five the cards show. */
  tags?: string[];
  /** The host's own photos (extras.images), media URLs already fixed. */
  images?: string[];
  /** The listing's free-form extras: amenities, host_name, host_bio, languages, host_avatar. */
  extras?: Record<string, unknown>;
  providerId?: string;
  /** The host's public page path, e.g. /homestay/mist-and-pine. */
  hostPagePath?: string | null;
  providerVerified?: boolean;
  /** This listing's paid membership is live (one membership per listing): the Member badge. */
  providerMember?: boolean;
  /** Its membership card number, e.g. AGN-00042. */
  memberNo?: string | null;
  /** This listing's free start is used up and unpaid: new bookings are refused (server lib/listingPlan.ts). */
  bookingsPaused?: boolean;
  /** Only the host sees it yet (server not_live): the page shows "Not live yet". */
  notLive?: boolean;
};

export const STAYS: Stay[] = [
  {
    id: 'norbu',
    name: "Norbu's Heritage Homestay",
    shortName: "Norbu's Heritage",
    area: 'Lebong · 2 km from Mall Rd',
    blurb: 'Lebong · tea estate view',
    hostName: 'Norbu Tamang',
    hostFirstName: 'Norbu',
    hostMonogram: 'N',
    hostMeta: 'Hosted by Norbu & Pema',
    rating: 4.9,
    reviews: 86,
    pricePerNight: 1800,
    priceUnit: 'night',
    chips: ['3 rooms', 'Kanchenjunga view', 'Meals included', 'Wi-Fi', 'NJP pickup'],
    listChips: ['Meals', 'NJP pickup'],
    photoLabel: 'homestay photo: tea garden view',
    heroLabel: 'hero photo: homestay, prayer flags',
    photoCount: 14,
    description:
      'A 120-year-old family bungalow above the Lebong tea estate. Pema cooks Nepali thalis from the garden; Norbu runs sunrise trips to Tiger Hill.',
    badge: 'MOST LOVED ✦',
    rooms: 'Deluxe room',
    featured: true,
    propertyType: 'homestay',
    amenities: ['meals', 'view', 'wifi', 'pickup', 'parking', 'heater'],
    distanceKm: 2,
  },
  {
    id: 'pahari',
    name: 'Pahari Soul Stay',
    shortName: 'Pahari Soul Stay',
    area: 'Ghoom · near monastery',
    blurb: 'Ghoom · near monastery',
    hostName: 'Dechen Bhutia',
    hostFirstName: 'Dechen',
    hostMonogram: 'D',
    hostMeta: 'Hosted by Dechen',
    rating: 4.8,
    reviews: 54,
    pricePerNight: 1450,
    priceUnit: 'night',
    chips: ['4 rooms', 'Bonfire', 'Pet friendly', 'Wi-Fi'],
    listChips: ['Bonfire', 'Pet friendly'],
    photoLabel: 'homestay photo: pine deck',
    heroLabel: 'hero photo: Ghoom hillside',
    photoCount: 9,
    description:
      'A quiet cedar house five minutes from Ghoom Monastery. Bonfire every clear night, and Dechen bakes churpee bread at dawn.',
    rooms: 'Garden room',
    propertyType: 'homestay',
    amenities: ['bonfire', 'pets', 'wifi', 'parking', 'heater'],
    distanceKm: 7,
  },
  {
    id: 'cloud9',
    name: 'Cloud 9 Backpackers',
    shortName: 'Cloud 9 Backpackers',
    area: 'Chowrasta · dorms & private rooms',
    blurb: 'Chowrasta · dorms & private rooms',
    hostName: 'Tenzing Lama',
    hostFirstName: 'Tenzing',
    hostMonogram: 'T',
    hostMeta: 'Hosted by Tenzing',
    rating: 4.7,
    reviews: 132,
    pricePerNight: 600,
    priceUnit: 'bed',
    chips: ['Dorms', 'Café inside', 'Work desk', 'Fast Wi-Fi'],
    listChips: ['Café inside', 'Work desk'],
    photoLabel: 'hostel photo: common room',
    heroLabel: 'hero photo: Chowrasta rooftop',
    photoCount: 21,
    description:
      'Bunks and small private rooms right off Chowrasta, with a café downstairs that stays open till the last conversation ends.',
    badge: 'YOUTH PICK ✦',
    rooms: 'Mixed dorm bed',
    propertyType: 'hostel',
    amenities: ['cafe', 'desk', 'wifi', 'heater'],
    distanceKm: 0.3,
  },
  {
    id: 'kanchen-view',
    name: 'Kanchenjunga View Lodge',
    shortName: 'Kanchenjunga View',
    area: 'Jalapahar · ridge road',
    blurb: 'Jalapahar · sunrise ridge',
    hostName: 'Anmol Pradhan',
    hostFirstName: 'Anmol',
    hostMonogram: 'A',
    hostMeta: 'Hosted by Anmol',
    rating: 4.6,
    reviews: 71,
    pricePerNight: 2100,
    priceUnit: 'night',
    chips: ['6 rooms', 'Kanchenjunga view', 'Meals included', 'Free parking'],
    listChips: ['Mountain view', 'Meals'],
    photoLabel: 'lodge photo: ridge sunrise',
    heroLabel: 'hero photo: Jalapahar ridge at dawn',
    photoCount: 17,
    description:
      'Every room on the ridge side faces the range. Anmol wakes guests at 4:40 AM on clear mornings so nobody misses first light on Kanchenjunga.',
    rooms: 'Ridge-facing room',
    propertyType: 'boutique',
    amenities: ['view', 'meals', 'parking', 'wifi', 'heater'],
    distanceKm: 3.5,
  },
  {
    id: 'tea-bungalow',
    name: 'Makaibari Planters Bungalow',
    shortName: 'Makaibari Bungalow',
    area: 'Kurseong · working tea estate',
    blurb: 'Kurseong · estate bungalow',
    hostName: 'Rina Chettri',
    hostFirstName: 'Rina',
    hostMonogram: 'R',
    hostMeta: 'Hosted by Rina',
    rating: 4.9,
    reviews: 39,
    pricePerNight: 4200,
    priceUnit: 'night',
    chips: ['4 rooms', 'Estate tour', 'All meals', 'Free parking', 'NJP pickup'],
    listChips: ['Estate tour', 'All meals'],
    photoLabel: 'bungalow photo: colonial verandah',
    heroLabel: 'hero photo: planters bungalow, tea slopes',
    photoCount: 26,
    description:
      'A restored planters bungalow inside a working estate. Mornings start with a plucking walk; evenings are a tasting flight on the verandah.',
    badge: 'SPLURGE ✦',
    rooms: 'Verandah suite',
    propertyType: 'boutique',
    amenities: ['meals', 'view', 'parking', 'pickup', 'wifi', 'heater'],
    distanceKm: 32,
  },
  {
    id: 'mall-rooms',
    name: 'Chowrasta Mall Rooms',
    shortName: 'Chowrasta Mall Rooms',
    area: 'Mall Road · on the square',
    blurb: 'Mall Road · steps from Chowrasta',
    hostName: 'Sonam Doma',
    hostFirstName: 'Sonam',
    hostMonogram: 'S',
    hostMeta: 'Hosted by Sonam',
    rating: 4.3,
    reviews: 208,
    pricePerNight: 1250,
    priceUnit: 'night',
    chips: ['8 rooms', 'Wi-Fi', 'Room heater', 'Café on site'],
    listChips: ['On the square', 'Wi-Fi'],
    photoLabel: 'guesthouse photo: Mall Road window',
    heroLabel: 'hero photo: Chowrasta square',
    photoCount: 11,
    description:
      'Plain, warm rooms directly on the square. You trade the view for being able to walk everywhere in under five minutes.',
    rooms: 'Standard double',
    propertyType: 'homestay',
    amenities: ['wifi', 'heater', 'cafe'],
    distanceKm: 0.1,
  },
  {
    id: 'sunrise-cottages',
    name: 'Tiger Hill Sunrise Cottages',
    shortName: 'Sunrise Cottages',
    area: 'Tiger Hill · 11 km from Mall Rd',
    blurb: 'Tiger Hill · walk to the viewpoint',
    hostName: 'Bikash Rai',
    hostFirstName: 'Bikash',
    hostMonogram: 'B',
    hostMeta: 'Hosted by Bikash',
    rating: 4.5,
    reviews: 63,
    pricePerNight: 1950,
    priceUnit: 'night',
    chips: ['5 cottages', 'Bonfire', 'Meals included', 'Free parking', 'Pet friendly'],
    listChips: ['Bonfire', 'Walk to viewpoint'],
    photoLabel: 'cottage photo: pine clearing',
    heroLabel: 'hero photo: cottages below Tiger Hill',
    photoCount: 13,
    description:
      'Five timber cottages a fifteen-minute walk below the Tiger Hill viewpoint, close enough to skip the 4 AM jeep queue entirely.',
    rooms: 'Pine cottage',
    propertyType: 'homestay',
    amenities: ['bonfire', 'meals', 'parking', 'pets', 'heater'],
    distanceKm: 11,
  },
  {
    id: 'monastery-house',
    name: 'Old Monastery Guest House',
    shortName: 'Old Monastery House',
    area: 'Ghoom · beside Yiga Choeling',
    blurb: 'Ghoom · beside the monastery',
    hostName: 'Karma Sherpa',
    hostFirstName: 'Karma',
    hostMonogram: 'K',
    hostMeta: 'Hosted by Karma',
    rating: 4.4,
    reviews: 47,
    pricePerNight: 900,
    priceUnit: 'night',
    chips: ['6 rooms', 'Wi-Fi', 'Free parking', 'Room heater'],
    listChips: ['Quiet', 'Free parking'],
    photoLabel: 'guest house photo: prayer wheels',
    heroLabel: 'hero photo: Yiga Choeling courtyard',
    photoCount: 8,
    description:
      'Simple rooms beside the oldest monastery in the hills. Morning prayers carry across the courtyard at six, and that is the alarm clock.',
    rooms: 'Twin room',
    propertyType: 'homestay',
    amenities: ['wifi', 'parking', 'heater'],
    distanceKm: 8,
  },
];

export type Driver = {
  id: string;
  name: string;
  vehicle: string;
  monogram: string;
  /** Sample data only: no screen paints this (Phase 6 check, 2026-12-02), so the literals below stay. */
  monogramColor: string;
  /**
   * Departure time and remaining seats are shared-jeep facts the backend has nowhere to store  - 
   * a listing row has one price and no schedule. They are present on seed drivers and absent on
   * live ones, and the card omits what it does not have rather than inventing a departure.
   */
  departs?: string;
  seatsLeft?: number;
  rating: number;
  fare: number;
  /** The driver's public number. Talking to a driver is the whole transaction. */
  providerPhone?: string | null;
  /**
   * Whether this provider actually cleared KYC. The list header used to assert "VERIFIED
   * DRIVERS" over every row regardless; a claim about a stranger's vetting has to come from
   * the row itself or not be made at all.
   */
  providerVerified?: boolean;
};

export const DRIVERS: Driver[] = [
  {
    id: 'suraj',
    name: 'Suraj Rai',
    vehicle: 'Bolero',
    monogram: 'S',
    monogramColor: '#5E4F2E',
    departs: '11:30 AM',
    seatsLeft: 3,
    rating: 4.8,
    fare: 300,
  },
  {
    id: 'prakash',
    name: 'Prakash Gurung',
    vehicle: 'Sumo',
    monogram: 'P',
    monogramColor: '#E07B39',
    departs: '12:15 PM',
    seatsLeft: 6,
    rating: 4.6,
    fare: 280,
  },
];

export type Place = {
  id: string;
  name: string;
  meta: string;
  rating: number;
  photoLabel: string;
  /** Remote photo URL when the place came from the backend. */
  photo?: string;
  chips?: string[];
  category: 'cafe' | 'restaurant' | 'shop';
  featured?: boolean;
  deal?: string;
  /** Cafés and shops are never booked - calling or walking in is the only action. */
  providerPhone?: string | null;
  location?: string;
  latitude?: number | null;
  longitude?: number | null;
};

export const PLACES: Place[] = [
  {
    id: 'himalayan-java',
    name: 'Himalayan Java, Chowrasta',
    meta: 'Open now · till 8 PM · ₹₹ · first-flush pourovers',
    rating: 4.7,
    photoLabel: 'café photo: window seat, mist view',
    category: 'cafe',
    featured: true,
    deal: 'PASS DEAL · 10% OFF',
  },
  {
    id: 'aamas',
    name: "Aama's Kitchen",
    meta: 'Steam momos · thukpa · ₹ · 5 min walk',
    rating: 4.9,
    photoLabel: 'momos',
    chips: ['Local favourite'],
    category: 'restaurant',
  },
  {
    id: 'tenzing-handlooms',
    name: 'Tenzing Handlooms',
    meta: 'Handwoven wool · Tibetan crafts · estate tea',
    rating: 4.8,
    photoLabel: 'wool shop',
    chips: ['Pass deal · free tea tasting'],
    category: 'shop',
  },
  {
    id: 'glenarys',
    name: "Glenary's Bakery",
    meta: 'Open now · till 7 PM · ₹₹ · since 1885',
    rating: 4.6,
    photoLabel: 'bakery counter',
    category: 'cafe',
  },
  {
    id: 'kunga',
    name: 'Kunga Restaurant',
    meta: 'Tibetan thukpa · shabhaley · ₹ · Chowrasta',
    rating: 4.7,
    photoLabel: 'thukpa bowl',
    category: 'restaurant',
  },
  {
    id: 'nathmulls',
    name: "Nathmull's Tea Room",
    meta: 'Estate teas · tasting flights · gift tins',
    rating: 4.8,
    photoLabel: 'tea tins',
    chips: ['Pass deal · 5% off tins'],
    category: 'shop',
  },
];

export type Trail = {
  id: string;
  name: string;
  difficulty: string;
  /** Sample data only: no screen paints this (Phase 6 check, 2026-12-02), so the literals below stay. */
  difficultyColor: string;
  meta: string;
  chips?: string[];
  photoLabel?: string;
  price: number;
  featured?: boolean;
  category: 'trails' | 'birds' | 'flora' | 'sanctuaries';
};

export const TRAILS: Trail[] = [
  {
    id: 'senchal',
    name: 'Senchal Sanctuary walk',
    difficulty: 'Moderate',
    difficultyColor: '#E07B39',
    meta: '5 km · 3 hrs · naturalist guide Dawa · ₹450',
    chips: ['Barking deer', 'Himalayan salamander', '240+ birds'],
    photoLabel: 'trail photo: Senchal forest',
    price: 450,
    featured: true,
    category: 'trails',
  },
  {
    id: 'happy-valley',
    name: 'Happy Valley estate walk',
    difficulty: 'Easy',
    difficultyColor: '#5E4F2E',
    meta: '2 km · 90 min · plucking demo · ₹250',
    price: 250,
    category: 'trails',
  },
  {
    id: 'rhodo',
    name: 'Rhododendron walk · Tiger Hill',
    difficulty: 'Easy',
    difficultyColor: '#5E4F2E',
    meta: '3 km · Sat 6 AM · guide Dawa · ₹350',
    price: 350,
    category: 'flora',
  },
  {
    id: 'singalila-birding',
    name: 'Singalila dawn birding',
    difficulty: 'Moderate',
    difficultyColor: '#E07B39',
    meta: '6 km · 4 hrs · scope provided · ₹600',
    chips: ['Satyr tragopan', 'Fire-tailed sunbird'],
    price: 600,
    category: 'birds',
  },
];

export const NATURE_SIGHTINGS = [
  { label: 'SPOTTED THIS WEEK', title: 'Red panda 🐾', meta: 'Singalila NP · 2 sightings' },
  { label: 'IN BLOOM NOW', title: 'Rhododendron 🌺', meta: 'Tiger Hill ridge · April' },
];

export const CULTURE_TILES = [
  { id: 'ghoom', title: 'Ghoom Monastery', meta: '1850 · Maitreya statue', photoLabel: 'monastery' },
  { id: 'dhr', title: 'DHR Toy Train', meta: 'UNESCO heritage rail', photoLabel: 'toy train' },
  { id: 'tea', title: 'Tea tasting rooms', meta: 'First flush sessions', photoLabel: 'tea tasting' },
  { id: 'food', title: 'Food trail', meta: 'Momos · thukpa · churpee', photoLabel: 'local food' },
];

export const CULTURE_EVENT = {
  label: 'THIS WEEKEND',
  title: 'Losar celebrations at Ghoom Monastery',
  meta: 'Sat–Sun · masked cham dances · free',
};

export const INTERESTS = [
  { id: 'nature', emoji: '🌿', title: 'Nature & wildlife', meta: 'Trails · red pandas · birds' },
  { id: 'food', emoji: '🍜', title: 'Local food', meta: 'Momos · thukpa · cafés' },
  { id: 'treks', emoji: '🏔', title: 'Treks & sunrise', meta: 'Tiger Hill · Sandakphu' },
  { id: 'culture', emoji: '🛕', title: 'Culture & heritage', meta: 'Monasteries · toy train' },
  { id: 'photo', emoji: '📸', title: 'Photo spots', meta: 'Viewpoints · tea gardens' },
  { id: 'shopping', emoji: '🧶', title: 'Shopping local', meta: 'Wool · crafts · estate tea' },
];

export const PROVIDER_ROLES = [
  { id: 'homestay', emoji: '🏠', kind: 'homestay' },
  { id: 'driver', emoji: '🚕', kind: 'driver' },
  { id: 'guide', emoji: '🧭', kind: 'driver' },
  { id: 'cafe', emoji: '☕', kind: 'shop' },
  { id: 'shop', emoji: '🧶', kind: 'shop' },
] as const;

export type ProviderRoleId = (typeof PROVIDER_ROLES)[number]['id'];
export type ProviderKind = (typeof PROVIDER_ROLES)[number]['kind'];

/** Seeded provider-side inbox so the dashboards aren't empty on first run. */
export const SEED_HOST_REQUESTS = [
  {
    id: 'kabir-garden',
    guest: 'Kabir S.',
    room: 'Garden room',
    dates: '19–21 Apr',
    guests: 3,
    amount: 4200,
    ago: '1 hr ago',
  },
];

export const SHOP_SCANS = [40, 55, 35, 70, 60, 90, 100];
export const SHOP_SCAN_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const HOST_CALENDAR = [
  { day: 12, state: 'booked' },
  { day: 13, state: 'booked' },
  { day: 14, state: 'free' },
  { day: 15, state: 'free' },
  { day: 16, state: 'booked' },
  { day: 17, state: 'free' },
  { day: 18, state: 'hold' },
] as const;
