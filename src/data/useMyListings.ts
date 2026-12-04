import { useCallback, useEffect, useState } from 'react';

import { isApiEnabled } from '@/api/client';
import { providerBookings } from '@/api/endpoints';
import type { ListingDTO, ProviderBookingDTO } from '@/api/types';
import { useStore } from '@/state/store';

/**
 * The listings this provider owns.
 *
 * Read from GET /api/bookings/provider rather than the public feed, because that route already
 * resolves "which listings are mine" against both a provider id and a bare user id (listings an
 * admin created on someone's behalf carry the latter). Filtering the public feed by provider_id
 * would silently miss those, and they are exactly the ones a provider most needs to edit.
 */
export function useMyListings(): {
  listings: Partial<ListingDTO>[];
  /** The bookings against these listings (My Listings counts each listing's new requests). */
  bookings: ProviderBookingDTO[];
  loading: boolean;
  error: string | null;
  reload: () => void;
} {
  const { state } = useStore();
  const enabled = isApiEnabled() && state.signedIn;

  const [listings, setListings] = useState<Partial<ListingDTO>[]>([]);
  const [bookings, setBookings] = useState<ProviderBookingDTO[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setError(null);

    providerBookings(controller.signal)
      .then((res) => {
        if (cancelled) return;
        setListings(res.listings ?? []);
        setBookings(res.items ?? []);
      })
      .catch((err: Error) => {
        if (cancelled || controller.signal.aborted) return;
        setListings([]);
        setError(err.message);
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [enabled, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return { listings, bookings, loading, error, reload };
}
