import { useCallback, useEffect, useState } from 'react';

import { isApiEnabled } from '@/api/client';
import { providerBookings } from '@/api/endpoints';
import type { ProviderInboxDTO } from '@/api/types';
import { useStore } from '@/state/store';

/**
 * Every booking against the listings this provider owns.
 *
 * The provider screens ran entirely on `SEED_HOST_REQUESTS` — a host who confirmed a request on
 * their phone confirmed nothing, and the guest's app, which reads from the server, never saw it.
 * This is the real inbox: GET /api/bookings/provider, with the guest's name and phone attached
 * and the same revenue stats the website's dashboard shows.
 *
 * One thing it deliberately does not offer is confirming. The backend has no confirm endpoint —
 * a booking becomes `confirmed` when the ₹1 commission settles against it, on the guest's side.
 * Declining is a cancellation, which the provider *is* permitted to do, and that is wired.
 */

const EMPTY: ProviderInboxDTO = {
  items: [],
  stats: { total: 0, confirmed: 0, pending: 0, revenue: 0 },
  listings: [],
};

export function useProviderInbox(): {
  inbox: ProviderInboxDTO;
  loading: boolean;
  error: string | null;
  /** True when this came from the backend rather than the bundled host requests. */
  live: boolean;
  reload: () => void;
} {
  const { state } = useStore();
  const enabled = isApiEnabled() && state.signedIn;

  const [inbox, setInbox] = useState<ProviderInboxDTO>(EMPTY);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setLive(false);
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
        setInbox({ ...EMPTY, ...res });
        setLive(true);
      })
      .catch((err: Error) => {
        if (cancelled || controller.signal.aborted) return;
        setInbox(EMPTY);
        setLive(false);
        setError(err.message);
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [enabled, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return { inbox, loading, error, live, reload };
}
