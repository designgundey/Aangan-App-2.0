import {
  AMENITIES,
  type AmenityId,
  type Driver,
  type Place,
  type PropertyType,
  type RoomRate,
  type Stay,
} from '@/data/content';

import type { ListingDTO } from './types';

/**
 * Translates a backend listing into the app's `Stay`.
 *
 * The two models do not line up, and this file is where that is handled openly:
 *
 *  - The backend stores **one flat price** per listing and has no room, rate
 *    plan, inclusion or cancellation-policy column. The booking funnel is built
 *    around rate plans, so when a listing carries none we derive a standard
 *    three-plan ladder from its price. It is a presentation-layer default, not
 *    invented inventory — `derivedRates` is true on any stay whose plans came
 *    from here, so the UI can say so.
 *  - `extras.rates` is read first. A backend that later stores real rate plans
 *    starts driving the app without a change on this side.
 */

/** Mall Road, the point every "distance from centre" is measured against. */
const CENTRE = { lat: 27.0416, lng: 88.2627 };

function haversineKm(lat: number, lng: number): number {
  const R = 6371;
  const dLat = ((lat - CENTRE.lat) * Math.PI) / 180;
  const dLng = ((lng - CENTRE.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((CENTRE.lat * Math.PI) / 180) *
      Math.cos((lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)) * 10) / 10;
}

/** Keywords that map free-text tags and amenity strings onto our amenity ids. */
const AMENITY_KEYWORDS: Record<AmenityId, string[]> = {
  meals: ['meal', 'breakfast', 'food', 'thali', 'dining', 'kitchen', 'culinary'],
  view: ['view', 'mountain', 'kanchenjunga', 'sunrise', 'scenic', 'panoram'],
  wifi: ['wifi', 'wi-fi', 'internet'],
  pickup: ['pickup', 'pick-up', 'transfer', 'njp', 'airport', 'station'],
  bonfire: ['bonfire', 'campfire', 'fire'],
  pets: ['pet'],
  cafe: ['cafe', 'café', 'coffee', 'tea room', 'bakery', 'beverage'],
  desk: ['desk', 'work', 'wfh', 'coworking'],
  parking: ['parking', 'car park'],
  heater: ['heater', 'heating', 'warm', 'fireplace'],
};

const AMENITY_IDS: AmenityId[] = AMENITIES.map((a) => a.id);
const AMENITY_LABEL = new Map<string, string>(AMENITIES.map((a) => [a.id, a.label]));

/** Amenity ids → their display labels, dropping any that no longer exist. */
function labelsFor(ids: AmenityId[]): string[] {
  return ids.map((id) => AMENITY_LABEL.get(id)).filter((l): l is string => typeof l === 'string');
}

function deriveAmenities(dto: ListingDTO): AmenityId[] {
  const extrasAmenities = Array.isArray(dto.extras?.amenities)
    ? (dto.extras.amenities as unknown[]).filter((a): a is string => typeof a === 'string')
    : [];
  const haystack = [...extrasAmenities, ...(dto.tags ?? []), dto.description]
    .join(' ')
    .toLowerCase();

  return AMENITY_IDS.filter((id) =>
    AMENITY_KEYWORDS[id].some((word) => haystack.includes(word))
  );
}

function derivePropertyType(dto: ListingDTO): PropertyType {
  const text = [...(dto.tags ?? []), dto.title, dto.description].join(' ').toLowerCase();
  if (text.includes('hostel') || text.includes('dorm') || text.includes('backpack')) return 'hostel';
  if (text.includes('boutique') || text.includes('retreat') || text.includes('bungalow')) {
    return 'boutique';
  }
  return 'homestay';
}

/** Rate plans a listing explicitly published, if the backend has grown them. */
function ratesFromExtras(dto: ListingDTO): RoomRate[] | null {
  const raw = dto.extras?.rates;
  if (!Array.isArray(raw) || raw.length === 0) return null;

  const rates = raw.flatMap((entry, i): RoomRate[] => {
    if (typeof entry !== 'object' || entry === null) return [];
    const r = entry as Record<string, unknown>;
    const price = Number(r.price_per_night ?? r.pricePerNight ?? r.price);
    if (!Number.isFinite(price) || price <= 0) return [];
    return [
      {
        id: String(r.id ?? `${dto.id}-rate-${i}`),
        room: String(r.room ?? r.name ?? 'Room'),
        plan: String(r.plan ?? 'Room only'),
        bed: String(r.bed ?? '1 double bed'),
        sizeSqft: Number(r.size_sqft ?? r.sizeSqft ?? 160),
        maxGuests: Number(r.max_guests ?? r.maxGuests ?? 2),
        pricePerNight: Math.round(price),
        inclusions: Array.isArray(r.inclusions)
          ? (r.inclusions as unknown[]).map(String)
          : [],
        freeCancelHours: Number(r.free_cancel_hours ?? r.freeCancelHours ?? 24),
        instant: r.instant !== false,
        left: Number(r.left ?? r.rooms_left ?? 4),
      },
    ];
  });

  return rates.length ? rates : null;
}

/**
 * The standard ladder derived from a single stored price: a cheaper
 * non-refundable plan, the listed price with breakfast, and a full-board plan.
 */
function deriveRates(dto: ListingDTO, amenities: AmenityId[]): RoomRate[] {
  const base = Math.max(1, Math.round(dto.price));
  const hostel = derivePropertyType(dto) === 'hostel';
  const room = hostel ? 'Dorm bed' : 'Standard room';
  const bed = hostel ? '1 bunk in shared dorm' : '1 double bed';
  const maxGuests = hostel ? 1 : 3;
  const amenityLabels = labelsFor(amenities);

  return [
    {
      id: `${dto.id}-saver`,
      room,
      plan: 'Room only · non-refundable',
      bed,
      sizeSqft: hostel ? 40 : 150,
      maxGuests,
      pricePerNight: Math.round(base * 0.85),
      inclusions: amenityLabels.slice(0, 2),
      freeCancelHours: 0,
      instant: true,
      left: 4,
    },
    {
      id: `${dto.id}-standard`,
      room,
      plan: 'Breakfast included',
      bed,
      sizeSqft: hostel ? 40 : 150,
      maxGuests,
      pricePerNight: base,
      inclusions: ['Breakfast for 2', ...amenityLabels.slice(0, 2)],
      freeCancelHours: 24,
      instant: true,
      left: 4,
    },
    {
      id: `${dto.id}-full`,
      room: hostel ? 'Private room' : 'Deluxe room',
      plan: 'All meals included',
      bed: hostel ? '1 double bed' : '1 king bed',
      sizeSqft: hostel ? 130 : 220,
      maxGuests: maxGuests + 1,
      pricePerNight: Math.round(base * 1.35),
      inclusions: ['Breakfast, lunch & dinner', ...amenityLabels.slice(0, 3)],
      freeCancelHours: 48,
      instant: true,
      left: 2,
    },
  ];
}

/** Backend listing → app Stay. */
export function listingToStay(dto: ListingDTO): Stay {
  const amenities = deriveAmenities(dto);
  const published = ratesFromExtras(dto);
  const rates = published ?? deriveRates(dto, amenities);

  // "Lebong, Darjeeling" → area "Lebong" for the compact result blurb.
  const area = dto.location?.split(',')[0]?.trim() || dto.location || 'Darjeeling';
  const distanceKm =
    dto.latitude != null && dto.longitude != null ? haversineKm(dto.latitude, dto.longitude) : 0;

  const cheapest = Math.min(...rates.map((r) => r.pricePerNight));
  const amenityLabels = labelsFor(amenities);

  return {
    id: dto.id,
    name: dto.title,
    shortName: dto.title,
    area: dto.location,
    blurb: [area, ...(dto.tags ?? []).slice(0, 1)].filter(Boolean).join(' · '),
    // The list endpoint carries no host name — only the detail endpoint carries a phone, and
    // neither carries a person's name. The badge is what we can honestly say.
    hostName: dto.provider_verified ? 'Verified host' : 'Host',
    hostFirstName: 'the host',
    hostMonogram: (dto.title.trim()[0] ?? 'D').toUpperCase(),
    hostMeta: dto.provider_verified ? 'Verified provider' : 'Local provider',
    rating: dto.rating || 0,
    reviews: dto.review_count || 0,
    pricePerNight: cheapest,
    priceUnit: derivePropertyType(dto) === 'hostel' ? 'bed' : 'night',
    chips: (dto.tags ?? []).slice(0, 5),
    listChips: amenityLabels.slice(0, 2),
    photoLabel: dto.title,
    heroLabel: dto.title,
    photoCount: 1,
    description: dto.description,
    rooms: rates[0]?.room ?? 'Room',
    propertyType: derivePropertyType(dto),
    amenities,
    rates,
    distanceKm,
    photo: dto.image || undefined,
    derivedRates: published === null,
    listingType: dto.type,
    providerPhone: dto.provider_phone ?? null,
    latitude: dto.latitude,
    longitude: dto.longitude,
  };
}

export function listingsToStays(items: ListingDTO[]): Stay[] {
  return items.map(listingToStay);
}

/* ── The other listing types ─────────────────────────────────────────────── */

/**
 * A stable colour per listing, so a driver's monogram doesn't change hue between renders or
 * between devices. Picked from the brand palette rather than generated, because an arbitrary
 * hash-to-hex lands outside the design system as often as not.
 */
const MONOGRAM_COLORS = ['#2C5E3B', '#E07B39', '#1E4029', '#A86416', '#B0483A'];

function monogramColorFor(id: string): string {
  let sum = 0;
  for (let i = 0; i < id.length; i += 1) sum = (sum + id.charCodeAt(i)) % 9973;
  return MONOGRAM_COLORS[sum % MONOGRAM_COLORS.length];
}

/** Reads a string off `extras`, which is free-form JSON on the listings table. */
function extraString(dto: ListingDTO, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = dto.extras?.[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

function extraNumber(dto: ListingDTO, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = dto.extras?.[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return undefined;
}

/**
 * Backend `driver` listing → the app's Driver card.
 *
 * `departs` and `seatsLeft` come from `extras` when a provider published them and are otherwise
 * left undefined — a shared jeep's schedule is not something the listings table models, and a
 * made-up departure time is the kind of detail a guest would plan a morning around.
 */
export function listingToDriver(dto: ListingDTO): Driver {
  const name = dto.title.trim();
  return {
    id: dto.id,
    name,
    vehicle: extraString(dto, 'vehicle', 'vehicle_type') ?? dto.tags?.[0] ?? 'Shared jeep',
    monogram: (name[0] ?? 'D').toUpperCase(),
    monogramColor: monogramColorFor(dto.id),
    departs: extraString(dto, 'departs', 'departure', 'departure_time'),
    seatsLeft: extraNumber(dto, 'seats_left', 'seatsLeft', 'seats'),
    rating: dto.rating || 0,
    fare: dto.price || 0,
    providerPhone: dto.provider_phone ?? null,
  };
}

export function listingsToDrivers(items: ListingDTO[]): Driver[] {
  return items.map(listingToDriver);
}

/** Which Eat & shop bucket a listing belongs in. The backend has `cafe` and `shop`. */
function placeCategory(dto: ListingDTO): Place['category'] {
  if (dto.type === 'shop') return 'shop';
  const haystack = `${dto.title} ${dto.description ?? ''} ${(dto.tags ?? []).join(' ')}`.toLowerCase();
  return /restaurant|kitchen|diner|momo|thali|eatery/.test(haystack) ? 'restaurant' : 'cafe';
}

/** Backend `cafe` / `shop` listing → the app's Place card. */
export function listingToPlace(dto: ListingDTO): Place {
  const area = dto.location?.split(',')[0]?.trim() || dto.location || 'Darjeeling';
  return {
    id: dto.id,
    name: dto.title,
    meta: [area, dto.price ? `₹${dto.price} for two` : null].filter(Boolean).join(' · '),
    rating: dto.rating || 0,
    photoLabel: dto.title,
    chips: (dto.tags ?? []).slice(0, 3),
    category: placeCategory(dto),
    // `featured` and `deal` are curation, and curation for these types lives on the website.
    featured: dto.extras?.featured === true,
    deal: extraString(dto, 'deal', 'offer'),
    providerPhone: dto.provider_phone ?? null,
    location: dto.location,
    latitude: dto.latitude,
    longitude: dto.longitude,
  };
}

export function listingsToPlaces(items: ListingDTO[]): Place[] {
  return items.map(listingToPlace);
}
