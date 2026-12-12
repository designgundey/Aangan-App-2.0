import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';

import { Wordmark } from './Wordmark';

/** Width / height of the wordmark artwork, the same one the hero uses. */
const RATIO = 1109 / 268;

/** The site's timing: `wordmark-reveal` and `wordmark-trace`, both 1.8s ease-out. */
export const SPLASH_DRAW_MS = 1800;

/**
 * The loading animation: the current "aangan" wordmark (the one in the hero, `Wordmark`) is
 * uncovered from left to right, like a pen moving across the page, by a clipping view that widens.
 *
 * With reduce-motion on, the finished wordmark is shown at once, as the site's
 * `prefers-reduced-motion` rule does.
 */
export function SplashWordmark({
  width,
  color = '#FFFFFF', // only used over a photo or the accent; the splash passes its own ink
  play = true,
  duration = SPLASH_DRAW_MS,
  onDrawn,
}: {
  width: number;
  color?: string;
  /**
   * When to start drawing. The splash screen holds this back until the native launch screen has
   * actually gone and the photo is up; started any earlier, the drawing plays out underneath the
   * launch screen and the user sees only its last moment.
   */
  play?: boolean;
  /** How long the drawing takes; the full 1.8 s by default. */
  duration?: number;
  /** Called once the drawing has finished (immediately with reduce-motion on). */
  onDrawn?: () => void;
}) {
  const height = width / RATIO;
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!play) return;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) {
          progress.setValue(1);
          onDrawn?.();
          return;
        }
        // Width is a layout prop, which the native driver cannot animate.
        Animated.timing(progress, {
          toValue: 1,
          duration,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }).start(({ finished }) => {
          if (finished && !cancelled) onDrawn?.();
        });
      });
    return () => {
      cancelled = true;
      progress.stopAnimation();
    };
    // Plays once, when `play` turns true.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play]);

  const revealWidth = progress.interpolate({ inputRange: [0, 1], outputRange: [0, width] });

  return (
    <View style={{ width, height }} accessibilityRole="image" accessibilityLabel="aangan">
      <Animated.View style={{ width: revealWidth, height, overflow: 'hidden' }}>
        {/* Fixed full width inside the widening clip, so the art is uncovered, not squeezed. */}
        <View style={{ width, height }}>
          <Wordmark height={height} color={color} label="" />
        </View>
      </Animated.View>
    </View>
  );
}
