import { useEffect, useState } from 'react';

import { isApiEnabled } from '@/api/client';
import { listingAvailability } from '@/api/endpoints';

/**
 * Whether the chosen nights are already booked or held on a listing.
 *
 * False when there is nothing to ask (no server, no dates, not a homestay) and when the check
 * fails: a flaky network must not tell a guest their nights are gone. The booking route still
 * refuses a real clash, so this is a courtesy, not the gate.
 */
export function useDatesTaken(
  listingId: string | undefined,
  checkIn: string,
  checkOut: string,
  enabled: boolean
): boolean {
  const [taken, setTaken] = useState(false);

  useEffect(() => {
    setTaken(false);
    if (!enabled || !isApiEnabled() || !listingId || !checkIn || !checkOut || checkOut <= checkIn) {
      return;
    }
    const controller = new AbortController();
    listingAvailability(listingId, checkIn, checkOut, controller.signal)
      .then((ranges) => setTaken(ranges.length > 0))
      .catch(() => {});
    return () => controller.abort();
  }, [listingId, checkIn, checkOut, enabled]);

  return taken;
}
