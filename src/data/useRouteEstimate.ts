import { useEffect, useState } from 'react';

import { isApiEnabled } from '@/api/client';
import { routeEstimate } from '@/api/endpoints';
import type { RouteEstimateDTO } from '@/api/types';

/**
 * Shared-jeep and taxi fare bands between two hubs, from GET /api/routes/estimate.
 *
 * The rides screen used to print ₹300 and ₹2,500 as literals in JSX, which meant the app and the
 * website could quote different fares for the same journey the moment either changed. The
 * backend owns these numbers; both clients now read them from the same place.
 */
export function useRouteEstimate(
  from: string,
  to: string
): { estimate: RouteEstimateDTO | null; loading: boolean } {
  const [estimate, setEstimate] = useState<RouteEstimateDTO | null>(null);
  const [loading, setLoading] = useState(isApiEnabled());

  useEffect(() => {
    if (!isApiEnabled()) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    routeEstimate(from, to, controller.signal)
      .then((dto) => !cancelled && setEstimate(dto))
      // The caller keeps a fallback band, so a failed estimate leaves the screen usable.
      .catch(() => !cancelled && setEstimate(null))
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [from, to]);

  return { estimate, loading };
}
