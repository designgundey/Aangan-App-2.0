import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { listingsToStays, listingToStay } from '@/api/adapt';
import { isApiEnabled } from '@/api/client';
import { getListing, listListings } from '@/api/endpoints';

import { STAYS, type Stay } from './content';

/**
 * The stay catalogue.
 *
 * With `EXPO_PUBLIC_API_URL` set, this is the backend's `homestay` listings.
 * Without it, the bundled seed content — so the app still runs, and demos, with
 * no server. The failure is surfaced rather than swallowed: when the API is
 * configured but unreachable, `error` is set and the screens say so instead of
 * quietly showing seed data as though it were live.
 */

export type StaysResult = {
  stays: Stay[];
  loading: boolean;
  error: string | null;
  /** True when these came from the backend rather than bundled seed content. */
  live: boolean;
  reload: () => void;
};

const LISTING_TYPE = 'homestay';

/**
 * `q` is handed to the server, which matches it against a listing's title, description and
 * location — so searching finds real inventory instead of filtering the bundled array. A
 * destination the search widget offers as a preset is still sent: it is a place name, and place
 * names are exactly what the server's `location` match is for.
 */
export function useStays(q?: string): StaysResult {
  const enabled = isApiEnabled();
  const [stays, setStays] = useState<Stay[]>(enabled ? [] : STAYS);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const live = useRef(!enabled ? false : true);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setError(null);

    listListings({ type: LISTING_TYPE, q, limit: 100, signal: controller.signal })
      .then((items) => {
        if (cancelled) return;
        setStays(listingsToStays(items));
        live.current = true;
      })
      .catch((err: Error) => {
        if (cancelled || controller.signal.aborted) return;
        setStays([]);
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
  }, [enabled, q, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return useMemo(
    () => ({ stays, loading, error, live: live.current, reload }),
    [stays, loading, error, reload]
  );
}

/**
 * Listings read in the last minute, by id. The stay page, its booking screen and the screens after
 * it each asked the server for the same listing; within a minute they now share one answer.
 */
const STAY_FRESH_MS = 60_000;
const recent = new Map<string, { stay: Stay; at: number }>();
const freshStay = (id?: string): Stay | undefined => {
  const hit = id ? recent.get(id) : undefined;
  return hit && Date.now() - hit.at < STAY_FRESH_MS ? hit.stay : undefined;
};

/**
 * A single stay: from a read in the last minute when there is one (stay page -> booking), else a
 * direct GET, for a deep-linked or refreshed detail URL too.
 */
export function useStay(id?: string): { stay: Stay | undefined; loading: boolean; error: string | null } {
  const enabled = isApiEnabled();
  const seed = useMemo(() => STAYS.find((s) => s.id === id), [id]);
  const cached = enabled ? freshStay(id) : undefined;

  const [stay, setStay] = useState<Stay | undefined>(cached ?? seed);
  const [loading, setLoading] = useState(enabled && !!id && !cached);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Without a server: the built-in stays, else the sample listings getListing answers from.
    if (!enabled && seed) {
      setStay(seed);
      return;
    }
    if (!id) return;
    const hit = freshStay(id);
    if (hit) {
      setStay(hit);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);
    setError(null);

    getListing(id, controller.signal)
      .then((dto) => {
        if (cancelled) return;
        const next = listingToStay(dto);
        recent.set(id, { stay: next, at: Date.now() });
        setStay(next);
      })
      .catch((err: Error) => {
        if (cancelled || controller.signal.aborted) return;
        setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [enabled, id, seed]);

  return { stay, loading, error };
}
