import { useEffect, useState } from 'react';

import { isApiEnabled } from '@/api/client';
import { weather } from '@/api/endpoints';
import type { WeatherDTO } from '@/api/types';

/**
 * Live conditions for a named location.
 *
 * The home screen used to greet everyone with "Darjeeling is misty ☁ 14°" from the string
 * table — the same sentence in July as in January. The backend has served real conditions all
 * along at GET /api/weather, which the website reads and the app did not.
 *
 * Returns null rather than throwing when there is no backend; the caller keeps its own copy for
 * that case, so a demo build still greets you with something.
 */
export function useWeather(location = 'darjeeling'): {
  data: WeatherDTO | null;
  loading: boolean;
} {
  const [data, setData] = useState<WeatherDTO | null>(null);
  const [loading, setLoading] = useState(isApiEnabled());

  useEffect(() => {
    if (!isApiEnabled()) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    weather(location, controller.signal)
      .then((dto) => !cancelled && setData(dto))
      .catch(() => {
        // Weather is decoration on top of the greeting — a failure falls back to the static
        // line rather than putting an error where someone's name goes.
        if (!cancelled) setData(null);
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [location]);

  return { data, loading };
}

/** How visible Kanchenjunga is, as one character. */
export function weatherIcon(kanchenjungaIndex: string | undefined): string {
  switch (kanchenjungaIndex) {
    case 'clear':
      return '☀';
    case 'partial':
      return '⛅';
    default:
      return '☁';
  }
}
