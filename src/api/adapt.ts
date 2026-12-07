import {
  AMENITIES,
  type AmenityId,
  type Driver,
  type Place,
  type PropertyType,
  type Stay,
} from '@/data/content';

import type { ListingDTO } from './types';
import { stayImagesFor } from '@/lib/listingMeta';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { maxGuestsFor } from '@/lib/guestLimit';

/**
 * Translates a backend listing into the app's `Stay`.
 *
 * A listing carries one price, and that price belongs to the provider: the traveller settles it
 * with them directly and 1 Darjeeling never touches it. So this adapter copies it across with a
 * unit label and stops there.
 *
 * It used to do more. From that single number it derived a three-plan rate ladder — a
 * non-refundable plan at 85%, a "Breakfast included" plan, a "Deluxe room · 1 king bed ·
 * 220 sq ft · all meals" plan at 135% — and assigned each a cancellation window of 0, 24 or 48
 * hours. None of it came from the host. The platform has no standing to state a meal plan or a
 * refund policy on a provider's behalf, and the guest and the host ended up looking at two
 * different numbers for the same booking. It is gone.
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

/** Backend listing → app Stay. */
export function listingToStay(dto: ListingDTO): Stay {
  const amenities = deriveAmenities(dto);

  // "Lebong, Darjeeling" → area "Lebong" for the compact result blurb.
  const area = dto.location?.split(',')[0]?.trim() || dto.location || 'Darjeeling';
  const distanceKm =
    dto.latitude != null && dto.longitude != null ? haversineKm(dto.latitude, dto.longitude) : 0;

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
    pricePerNight: Math.max(0, Math.round(dto.price)),
    priceUnit: derivePropertyType(dto) === 'hostel' ? 'bed' : 'night',
    chips: (dto.tags ?? []).slice(0, 5),
    listChips: amenityLabels.slice(0, 2),
    photoLabel: dto.title,
    heroLabel: dto.title,
    photoCount: 1,
    description: dto.description,
    rooms: derivePropertyType(dto) === 'hostel' ? 'Dorm bed' : 'Room',
    propertyType: derivePropertyType(dto),
    amenities,
    distanceKm,
    photo: fixMediaUrl(dto.image || stayImagesFor(dto)[0]) || undefined,
    listingType: dto.type,
    maxGuests: maxGuestsFor(dto),
    providerPhone: dto.provider_phone ?? null,
    latitude: dto.latitude,
    longitude: dto.longitude,
    locationVerified: Boolean((dto.extras as Record<string, unknown> | undefined)?.location_verified),
    tags: dto.tags ?? [],
    images: stayImagesFor(dto).map((u) => fixMediaUrl(u)).filter((u): u is string => !!u),
    extras: dto.extras ?? {},
    providerId: dto.provider_id,
    providerVerified: dto.provider_verified,
    hostPagePath: dto.host_page_path ?? null,
    bookingsPaused: dto.bookings_paused === true,
    notLive: dto.not_live === true,
    providerMember: dto.provider_member === true,
    memberNo: dto.member_no ?? null,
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
 *
 * Kept literal (Phase 6): this is data on the adapted listing (`monogramColor`) and no screen paints it
 * today; a screen that does should draw the monogram from the theme instead.
 */
const MONOGRAM_COLORS = ['#5E4F2E', '#E07B39', '#1E4029', '#A86416', '#B0483A'];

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
    providerVerified: dto.provider_verified === true,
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
    photo: fixMediaUrl(dto.image || stayImagesFor(dto)[0]) || undefined,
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
