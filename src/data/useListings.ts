import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { isApiEnabled } from '@/api/client';
import { listListings, type RideQuery } from '@/api/endpoints';
import type { ListingDTO, ListingType } from '@/api/types';

/**
 * One listing feed, for any of the backend's types.
 *
 * The app used to ask the server for `homestay` and nothing else, so Rides, Eat, Nature and
 * Culture rendered bundled demo content that could never match the website. This is the shared
 * fetch behind all of them: same query, same abort handling, same honesty about where the rows
 * came from. Each screen still owns the adapter that turns a listing into its own shape.
 *
 * `live` is the important one. It is false whenever the rows on screen are seed content — no
 * backend configured — so a screen can say so rather than passing fixtures off as inventory.
 */

export type ListingsResult = {
  items: ListingDTO[];
  loading: boolean;
  error: string | null;
  /** True when these came from the backend rather than bundled seed content. */
  live: boolean;
  reload: () => void;
};

export type UseListingsOptions = {
  /** Free-text search, passed to the server so it matches title, description and location. */
  q?: string;
  limit?: number;
  /** Drivers: the ride search (trip, place, near me), weighed by the server over every driver. */
  ride?: RideQuery;
};

export function useListings(
  type: ListingType | string,
  { q, limit = 100, ride }: UseListingsOptions = {}
): ListingsResult {
  const enabled = isApiEnabled();
  const [items, setItems] = useState<ListingDTO[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const live = useRef(false);

  useEffect(() => {
    if (!enabled) {
      live.current = false;
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setError(null);

    listListings({ type, q, limit, ride, signal: controller.signal })
      .then((rows) => {
        if (cancelled) return;
        setItems(rows);
        live.current = true;
      })
      .catch((err: Error) => {
        if (cancelled || controller.signal.aborted) return;
        // Clearing rather than falling back: a screen showing seed content after a failed live
        // request is the one outcome nobody can debug.
        setItems([]);
        live.current = false;
        setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the ride search by value
  }, [enabled, type, q, limit, nonce, JSON.stringify(ride ?? null)]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return useMemo(
    () => ({ items, loading, error, live: live.current, reload }),
    [items, loading, error, reload]
  );
}
