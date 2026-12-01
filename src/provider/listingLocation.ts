import { api } from '@/api/client';

/**
 * Confirming where ONE listing is (decision 2026-11-26: each listing verifies on its own), by its
 * Google Maps link, the phone's location, or both. Phones in the hills are often a few hundred
 * metres off, so with both the link sets the exact spot and the phone only confirms the host is
 * there; a phone that disagrees never fails the check (backend lib/locationCheck.ts).
 * Kept here rather than in src/api/endpoints.ts, whose verifyListingLocation only sends a link.
 */

/** Homestays, cafes and shops have a place; drivers and guides go out to travellers. */
export const hasPlaceToVerify = (type: string | null | undefined) => type === 'homestay' || type === 'cafe' || type === 'shop';

/** One reading from the phone, as src/location/live.ts takes it. */
export type PhoneFix = { latitude: number; longitude: number; accuracy: number; mocked?: boolean };

export type LocationSource = 'google_maps_link' | 'live_capture' | 'maps_link_on_site';

/** POST /api/listings/:id/location/verify's `location`. */
export type ListingLocation = {
  verified: true;
  latitude: number;
  longitude: number;
  maps_url: string;
  verified_at: string;
  source: LocationSource;
  accuracy_m?: number;
  /** Both were given: how far the phone was from the link's pin, in metres. */
  gps_gap_m?: number;
};

/** What a listing stores as extras.location_verified. */
export type LocationStamp = { verified_at?: string; source?: string; accuracy_m?: number; gps_gap_m?: number };

/** The body both the per-listing check and the sign-up's `location_check` take. */
export function locationCheckBody(check: { mapsUrl?: string; fix?: PhoneFix | null }): {
  maps_url?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  mocked?: boolean;
} {
  const link = (check.mapsUrl ?? '').trim();
  const fix = check.fix;
  return {
    ...(link ? { maps_url: link } : {}),
    ...(fix
      ? { latitude: fix.latitude, longitude: fix.longitude, accuracy: fix.accuracy, ...(fix.mocked ? { mocked: true } : {}) }
      : {}),
  };
}

/** Verifies one listing's place. Errors carry the server's `detail`, in words for the host. */
export async function verifyListingPlace(
  listingId: string,
  check: { mapsUrl?: string; fix?: PhoneFix | null }
): Promise<ListingLocation> {
  const res = await api.post<{ location: ListingLocation }>(
    `/api/listings/${listingId}/location/verify`,
    locationCheckBody(check),
    { auth: true }
  );
  return res.location;
}

/** Reads a pasted Google Maps link into a pin (GET /api/geocode/maps-link). Verifies nothing. */
export async function readMapsLink(
  url: string,
  signal?: AbortSignal
): Promise<{ latitude: number; longitude: number; maps_url: string }> {
  return api.get<{ latitude: number; longitude: number; maps_url: string }>(
    `/api/geocode/maps-link?url=${encodeURIComponent(url)}`,
    { signal }
  );
}
