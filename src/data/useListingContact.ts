import { useEffect, useState } from 'react';

import { isApiEnabled } from '@/api/client';
import { getListing } from '@/api/endpoints';

/**
 * How to reach the provider behind a listing.
 *
 * A booking made on this device already carries the number, because the booking screen copied it
 * off the stay. A booking that arrived from `GET /api/bookings/me` does not: that route returns a
 * trimmed listing with no `provider_phone` and no coordinates. Reinstalling the app, or signing in
 * on a second phone, therefore used to leave the confirmation screen with no way to reach anyone.
 *
 * So the seed is used when it exists and the listing is fetched when it does not. The detail
 * endpoint is the only one that carries the contact line.
 */

export type ListingContact = {
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
};

export function useListingContact(
  listingId: string | undefined,
  seed?: Partial<ListingContact>
): ListingContact {
  const seeded: ListingContact = {
    phone: seed?.phone ?? null,
    latitude: seed?.latitude ?? null,
    longitude: seed?.longitude ?? null,
  };

  const [contact, setContact] = useState<ListingContact>(seeded);

  const seedPhone = seeded.phone;
  const seedLat = seeded.latitude;
  const seedLng = seeded.longitude;

  useEffect(() => {
    // Nothing to fetch: either we already have the number, or there is no server to ask.
    if (!listingId || !isApiEnabled() || seedPhone) {
      setContact({ phone: seedPhone, latitude: seedLat, longitude: seedLng });
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    getListing(listingId, controller.signal)
      .then((dto) => {
        if (cancelled) return;
        setContact({
          phone: dto.provider_phone ?? null,
          latitude: dto.latitude ?? seedLat,
          longitude: dto.longitude ?? seedLng,
        });
      })
      // A listing that has since been taken down leaves the seed in place; the screen shows
      // "no number published" rather than an error, which is the honest outcome either way.
      .catch(() => {});

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [listingId, seedPhone, seedLat, seedLng]);

  return contact;
}
