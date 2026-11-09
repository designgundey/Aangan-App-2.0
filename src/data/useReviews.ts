import { useCallback, useEffect, useState } from 'react';

import { isApiEnabled } from '@/api/client';
import { listingReviews } from '@/api/endpoints';
import type { ReviewDTO, ReviewSummaryDTO } from '@/api/types';

/**
 * The reviews written about one listing.
 *
 * The star rating and the count were already live — the listings feed computes both server-side
 * and `listingToStay` carries them through. What was missing was everything a guest actually
 * reads: the words. GET /api/reviews/listing/:id has served them all along.
 */
export function useReviews(listingId?: string): {
  reviews: ReviewDTO[];
  summary: ReviewSummaryDTO | null;
  loading: boolean;
  reload: () => void;
  /** A homestay, driver or guide this reader has no completed booking with: no review form. */
  stayRequired: boolean;
} {
  const [reviews, setReviews] = useState<ReviewDTO[]>([]);
  const [summary, setSummary] = useState<ReviewSummaryDTO | null>(null);
  const [stayRequired, setStayRequired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!isApiEnabled() || !listingId) return;
    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    listingReviews(listingId, controller.signal)
      .then((res) => {
        if (cancelled) return;
        setReviews(res.reviews ?? []);
        setSummary(res.summary ?? null);
        setStayRequired(res.can_review?.code === 'stay_required');
      })
      // A listing with no reviews and a listing whose reviews failed to load look the same to a
      // guest, so there is nothing useful to say — the section simply does not render.
      .catch(() => {
        if (!cancelled) setReviews([]);
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [listingId, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return { reviews, summary, loading, reload, stayRequired };
}
