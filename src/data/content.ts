/**
 * Seed content for the prototype. Every field here maps to something visible in
 * the design handoff. Replace this module with API calls when the backend lands
 * — nothing else in the app reads content from anywhere but `@/data/content`.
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
export type RoomRate = {
  id: string;
  /** Room name — repeated across rate plans for the same physical room. */
  room: string;
  /** Rate plan name, e.g. "Room only" / "Breakfast included". */
  plan: string;
  bed: string;
  sizeSqft: number;
  maxGuests: number;
  pricePerNight: number;
  inclusions: string[];
  /**
   * Hours before check-in that a free cancellation is still allowed. 0 means
   * the rate is non-refundable — cheaper, exactly as it is on a real OTA.
   */
  freeCancelHours: number;
  /** Instant-confirm rates book straight through; the rest go to the host. */
  instant: boolean;
  /** Rooms left at this rate — drives the "only N left" urgency line. */
  left: number;
};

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
  rates: RoomRate[];
  /** Distance from Mall Road in km — the "distance from centre" sort. */
  distanceKm: number;
  /** Struck-through pre-discount price, the way OTA results show a saving. */
  strikePrice?: number;
  /** Remote photo URL when the stay came from the backend. */
  photo?: string;
  /**
   * The host's public number, straight off `provider_phone`. Null on seed stays and on any
   * listing whose provider row carries no contact line — the UI offers no call button rather
   * than a dead one.
   */
  providerPhone?: string | null;
  /** The listing's map pin, so directions go to the property and not to a name search. */
  latitude?: number | null;
  longitude?: number | null;
  /**
   * True when the rate plans were derived from a single stored price rather
   * than published by the provider. The rate list says so, so nobody mistakes
   * a presentation default for real inventory.
   */
  derivedRates?: boolean;
  /** The backend's own `type` discriminator, kept for the booking payload. */
  listingType?: string;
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
    photoLabel: 'homestay photo — tea garden view',
    heroLabel: 'hero photo — homestay, prayer flags',
    photoCount: 14,
    description:
      'A 120-year-old family bungalow above the Lebong tea estate. Pema cooks Nepali thalis from the garden; Norbu runs sunrise trips to Tiger Hill.',
    badge: 'MOST LOVED ✦',
    rooms: 'Deluxe room',
    featured: true,
    propertyType: 'homestay',
    amenities: ['meals', 'view', 'wifi', 'pickup', 'parking', 'heater'],
    distanceKm: 2,
    strikePrice: 2200,
    rates: [
      {
        id: 'norbu-deluxe-bb',
        room: 'Deluxe room',
        plan: 'Breakfast included',
        bed: '1 king bed',
        sizeSqft: 220,
        maxGuests: 3,
        pricePerNight: 1800,
        inclusions: ['Breakfast for 2', 'Kanchenjunga-facing window', 'Room heater'],
        freeCancelHours: 48,
        instant: true,
        left: 2,
      },
      {
        id: 'norbu-deluxe-ap',
        room: 'Deluxe room',
        plan: 'All meals included',
        bed: '1 king bed',
        sizeSqft: 220,
        maxGuests: 3,
        pricePerNight: 2400,
        inclusions: ['Breakfast, lunch & dinner', 'Evening tea & pakoras', 'Room heater'],
        freeCancelHours: 48,
        instant: true,
        left: 2,
      },
      {
        id: 'norbu-attic',
        room: 'Attic room',
        plan: 'Room only · non-refundable',
        bed: '2 single beds',
        sizeSqft: 160,
        maxGuests: 2,
        pricePerNight: 1350,
        inclusions: ['Shared bathroom', 'Garden access'],
        freeCancelHours: 0,
        instant: true,
        left: 1,
      },
      {
        id: 'norbu-cottage',
        room: 'Garden cottage',
        plan: 'Host approves · all meals',
        bed: '1 queen + 1 single',
        sizeSqft: 340,
        maxGuests: 4,
        pricePerNight: 3200,
        inclusions: ['Private entrance', 'All meals', 'Sunrise trip to Tiger Hill'],
        freeCancelHours: 72,
        instant: false,
        left: 1,
      },
    ],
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
    photoLabel: 'homestay photo — pine deck',
    heroLabel: 'hero photo — Ghoom hillside',
    photoCount: 9,
    description:
      'A quiet cedar house five minutes from Ghoom Monastery. Bonfire every clear night, and Dechen bakes churpee bread at dawn.',
    rooms: 'Garden room',
    propertyType: 'homestay',
    amenities: ['bonfire', 'pets', 'wifi', 'parking', 'heater'],
    distanceKm: 7,
    rates: [
      {
        id: 'pahari-garden-ro',
        room: 'Garden room',
        plan: 'Room only',
        bed: '1 queen bed',
        sizeSqft: 180,
        maxGuests: 2,
        pricePerNight: 1450,
        inclusions: ['Bonfire access', 'Pets welcome'],
        freeCancelHours: 24,
        instant: true,
        left: 3,
      },
      {
        id: 'pahari-garden-bb',
        room: 'Garden room',
        plan: 'Breakfast included',
        bed: '1 queen bed',
        sizeSqft: 180,
        maxGuests: 2,
        pricePerNight: 1750,
        inclusions: ['Churpee bread breakfast', 'Bonfire access', 'Pets welcome'],
        freeCancelHours: 24,
        instant: true,
        left: 3,
      },
      {
        id: 'pahari-pine',
        room: 'Pine deck suite',
        plan: 'Breakfast included',
        bed: '1 king bed',
        sizeSqft: 300,
        maxGuests: 4,
        pricePerNight: 2600,
        inclusions: ['Private deck', 'Breakfast for 2', 'Monastery walk'],
        freeCancelHours: 48,
        instant: true,
        left: 1,
      },
    ],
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
    photoLabel: 'hostel photo — common room',
    heroLabel: 'hero photo — Chowrasta rooftop',
    photoCount: 21,
    description:
      'Bunks and small private rooms right off Chowrasta, with a café downstairs that stays open till the last conversation ends.',
    badge: 'YOUTH PICK ✦',
    rooms: 'Mixed dorm bed',
    propertyType: 'hostel',
    amenities: ['cafe', 'desk', 'wifi', 'heater'],
    distanceKm: 0.3,
    rates: [
      {
        id: 'cloud9-dorm',
        room: 'Mixed dorm bed',
        plan: 'Room only · non-refundable',
        bed: '1 bunk in 8-bed dorm',
        sizeSqft: 40,
        maxGuests: 1,
        pricePerNight: 600,
        inclusions: ['Locker', 'Linen', 'Fast Wi-Fi'],
        freeCancelHours: 0,
        instant: true,
        left: 6,
      },
      {
        id: 'cloud9-dorm-bb',
        room: 'Mixed dorm bed',
        plan: 'Breakfast included',
        bed: '1 bunk in 8-bed dorm',
        sizeSqft: 40,
        maxGuests: 1,
        pricePerNight: 780,
        inclusions: ['Café breakfast', 'Locker', 'Linen'],
        freeCancelHours: 24,
        instant: true,
        left: 6,
      },
      {
        id: 'cloud9-private',
        room: 'Private double',
        plan: 'Breakfast included',
        bed: '1 double bed',
        sizeSqft: 130,
        maxGuests: 2,
        pricePerNight: 1500,
        inclusions: ['Ensuite bathroom', 'Café breakfast', 'Work desk'],
        freeCancelHours: 24,
        instant: true,
        left: 2,
      },
    ],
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
    photoLabel: 'lodge photo — ridge sunrise',
    heroLabel: 'hero photo — Jalapahar ridge at dawn',
    photoCount: 17,
    description:
      'Every room on the ridge side faces the range. Anmol wakes guests at 4:40 AM on clear mornings so nobody misses first light on Kanchenjunga.',
    rooms: 'Ridge-facing room',
    propertyType: 'boutique',
    amenities: ['view', 'meals', 'parking', 'wifi', 'heater'],
    distanceKm: 3.5,
    strikePrice: 2600,
    rates: [
      {
        id: 'kanchen-ridge-bb',
        room: 'Ridge-facing room',
        plan: 'Breakfast included',
        bed: '1 king bed',
        sizeSqft: 240,
        maxGuests: 3,
        pricePerNight: 2100,
        inclusions: ['Breakfast for 2', 'Sunrise wake-up call', 'Room heater'],
        freeCancelHours: 48,
        instant: true,
        left: 4,
      },
      {
        id: 'kanchen-valley',
        room: 'Valley-facing room',
        plan: 'Room only · non-refundable',
        bed: '2 single beds',
        sizeSqft: 200,
        maxGuests: 2,
        pricePerNight: 1600,
        inclusions: ['Room heater', 'Free parking'],
        freeCancelHours: 0,
        instant: true,
        left: 2,
      },
    ],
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
    photoLabel: 'bungalow photo — colonial verandah',
    heroLabel: 'hero photo — planters bungalow, tea slopes',
    photoCount: 26,
    description:
      'A restored planters bungalow inside a working estate. Mornings start with a plucking walk; evenings are a tasting flight on the verandah.',
    badge: 'SPLURGE ✦',
    rooms: 'Verandah suite',
    propertyType: 'boutique',
    amenities: ['meals', 'view', 'parking', 'pickup', 'wifi', 'heater'],
    distanceKm: 32,
    rates: [
      {
        id: 'tea-verandah',
        room: 'Verandah suite',
        plan: 'All meals + estate tour',
        bed: '1 four-poster king',
        sizeSqft: 420,
        maxGuests: 3,
        pricePerNight: 4200,
        inclusions: ['All meals', 'Plucking walk', 'Tasting flight', 'NJP pickup'],
        freeCancelHours: 72,
        instant: false,
        left: 1,
      },
      {
        id: 'tea-garden-room',
        room: 'Garden room',
        plan: 'Breakfast included',
        bed: '1 queen bed',
        sizeSqft: 260,
        maxGuests: 2,
        pricePerNight: 3100,
        inclusions: ['Breakfast for 2', 'Estate walk'],
        freeCancelHours: 48,
        instant: true,
        left: 2,
      },
    ],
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
    photoLabel: 'guesthouse photo — Mall Road window',
    heroLabel: 'hero photo — Chowrasta square',
    photoCount: 11,
    description:
      'Plain, warm rooms directly on the square — you trade the view for being able to walk everywhere in under five minutes.',
    rooms: 'Standard double',
    propertyType: 'homestay',
    amenities: ['wifi', 'heater', 'cafe'],
    distanceKm: 0.1,
    rates: [
      {
        id: 'mall-standard',
        room: 'Standard double',
        plan: 'Room only · non-refundable',
        bed: '1 double bed',
        sizeSqft: 150,
        maxGuests: 2,
        pricePerNight: 1250,
        inclusions: ['Room heater', 'Wi-Fi'],
        freeCancelHours: 0,
        instant: true,
        left: 5,
      },
      {
        id: 'mall-square',
        room: 'Square-facing room',
        plan: 'Breakfast included',
        bed: '1 double bed',
        sizeSqft: 170,
        maxGuests: 3,
        pricePerNight: 1650,
        inclusions: ['Breakfast', 'Square-facing window', 'Room heater'],
        freeCancelHours: 24,
        instant: true,
        left: 3,
      },
    ],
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
    photoLabel: 'cottage photo — pine clearing',
    heroLabel: 'hero photo — cottages below Tiger Hill',
    photoCount: 13,
    description:
      'Five timber cottages a fifteen-minute walk below the Tiger Hill viewpoint — close enough to skip the 4 AM jeep queue entirely.',
    rooms: 'Pine cottage',
    propertyType: 'homestay',
    amenities: ['bonfire', 'meals', 'parking', 'pets', 'heater'],
    distanceKm: 11,
    strikePrice: 2300,
    rates: [
      {
        id: 'sunrise-cottage-bb',
        room: 'Pine cottage',
        plan: 'Breakfast included',
        bed: '1 queen bed',
        sizeSqft: 210,
        maxGuests: 3,
        pricePerNight: 1950,
        inclusions: ['Breakfast for 2', 'Bonfire', 'Free parking'],
        freeCancelHours: 24,
        instant: true,
        left: 3,
      },
      {
        id: 'sunrise-cottage-ap',
        room: 'Pine cottage',
        plan: 'All meals + guided sunrise walk',
        bed: '1 queen bed',
        sizeSqft: 210,
        maxGuests: 3,
        pricePerNight: 2800,
        inclusions: ['All meals', 'Guided 4:30 AM walk', 'Bonfire'],
        freeCancelHours: 48,
        instant: false,
        left: 2,
      },
    ],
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
    photoLabel: 'guest house photo — prayer wheels',
    heroLabel: 'hero photo — Yiga Choeling courtyard',
    photoCount: 8,
    description:
      'Simple rooms beside the oldest monastery in the hills. Morning prayers carry across the courtyard at six — that is the alarm clock.',
    rooms: 'Twin room',
    propertyType: 'homestay',
    amenities: ['wifi', 'parking', 'heater'],
    distanceKm: 8,
    rates: [
      {
        id: 'monastery-twin',
        room: 'Twin room',
        plan: 'Room only',
        bed: '2 single beds',
        sizeSqft: 140,
        maxGuests: 2,
        pricePerNight: 900,
        inclusions: ['Room heater', 'Wi-Fi'],
        freeCancelHours: 24,
        instant: true,
        left: 4,
      },
      {
        id: 'monastery-family',
        room: 'Family room',
        plan: 'Breakfast included',
        bed: '1 double + 2 single',
        sizeSqft: 260,
        maxGuests: 4,
        pricePerNight: 1400,
        inclusions: ['Breakfast for 4', 'Room heater'],
        freeCancelHours: 24,
        instant: true,
        left: 2,
      },
    ],
  },
];

export type Driver = {
  id: string;
  name: string;
  vehicle: string;
  monogram: string;
  monogramColor: string;
  /**
   * Departure time and remaining seats are shared-jeep facts the backend has nowhere to store —
   * a listing row has one price and no schedule. They are present on seed drivers and absent on
   * live ones, and the card omits what it does not have rather than inventing a departure.
   */
  departs?: string;
  seatsLeft?: number;
  rating: number;
  fare: number;
  /** The driver's public number. Talking to a driver is the whole transaction. */
  providerPhone?: string | null;
};

export const DRIVERS: Driver[] = [
  {
    id: 'suraj',
    name: 'Suraj Rai',
    vehicle: 'Bolero',
    monogram: 'S',
    monogramColor: '#2C5E3B',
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
  chips?: string[];
  category: 'cafe' | 'restaurant' | 'shop';
  featured?: boolean;
  deal?: string;
  /** Cafés and shops are never booked — calling or walking in is the only action. */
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
    photoLabel: 'café photo — window seat, mist view',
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
    photoLabel: 'trail photo — Senchal forest',
    price: 450,
    featured: true,
    category: 'trails',
  },
  {
    id: 'happy-valley',
    name: 'Happy Valley estate walk',
    difficulty: 'Easy',
    difficultyColor: '#2C5E3B',
    meta: '2 km · 90 min · plucking demo · ₹250',
    price: 250,
    category: 'trails',
  },
  {
    id: 'rhodo',
    name: 'Rhododendron walk · Tiger Hill',
    difficulty: 'Easy',
    difficultyColor: '#2C5E3B',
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
  { id: 'cafe', emoji: '☕', kind: 'shop' },
  { id: 'shop', emoji: '🧶', kind: 'shop' },
  { id: 'guide', emoji: '🌿', kind: 'guide' },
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

export const REFERRALS = [
  { id: 'riya', name: 'Riya M.', monogram: 'R', color: '#E07B39', status: 'rewarded' as const },
  { id: 'kabir', name: 'Kabir S.', monogram: 'K', color: '#17211B', status: 'pending' as const },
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
