import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * Whether this screen is the one in front and the app is open. Screens stay mounted under the ones
 * pushed over them (Home under every tab), so anything that loops (a banner timer, a video, a
 * typing placeholder) checks this and rests while nobody can see it.
 */
export function useOnScreen(): boolean {
  const [focused, setFocused] = useState(true);
  const [active, setActive] = useState(AppState.currentState === 'active');

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => setActive(next === 'active'));
    return () => sub.remove();
  }, []);

  return focused && active;
}
