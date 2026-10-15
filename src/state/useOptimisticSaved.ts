import { useEffect, useState } from 'react';

/**
 * A heart's own copy of "is this saved", for flipping on the press.
 *
 * The store's `savedIds` update re-renders every screen that reads the store, so a heart that waits
 * for it changes colour a beat after the tap. Flip this copy first; it resyncs whenever the store's
 * value changes, which also undoes the flip if the store rolls a refused save back.
 */
export function useOptimisticSaved(saved: boolean) {
  const [liked, setLiked] = useState(saved);
  useEffect(() => setLiked(saved), [saved]);
  return [liked, setLiked] as const;
}
