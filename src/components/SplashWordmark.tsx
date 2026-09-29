import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { WORDMARK_PATHS, WORDMARK_PATH_LENGTHS, WORDMARK_VIEWBOX } from './splashWordmarkPaths';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The site's timing: `wordmark-reveal` and `wordmark-trace`, both 1.8s ease-out. */
export const SPLASH_DRAW_MS = 1800;

/**
 * The website's loading animation (frontend/index.html, #app-splash), redrawn natively.
 *
 * Two things happen together, exactly as on the site:
 *   - reveal: the wordmark is uncovered from left to right, like a pen moving across the page
 *     (the site's `clip-path: inset(0 100% 0 0)` → `inset(0)`); here a clipping view widens;
 *   - trace: a stroke runs along the outline as it appears (`stroke-dashoffset` 1 → 0).
 *
 * With reduce-motion on, the finished wordmark is shown at once, as the site's
 * `prefers-reduced-motion` rule does.
 */
export function SplashWordmark({
  width,
  color = '#FFFFFF',
  play = true,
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
  /** Called once the drawing has finished (immediately with reduce-motion on). */
  onDrawn?: () => void;
}) {
  const height = (width * WORDMARK_VIEWBOX.height) / WORDMARK_VIEWBOX.width;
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
        // Width and stroke offset are layout/SVG props, which the native driver cannot animate.
        Animated.timing(progress, {
          toValue: 1,
          duration: SPLASH_DRAW_MS,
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
        <Svg
          width={width}
          height={height}
          viewBox={`0 0 ${WORDMARK_VIEWBOX.width} ${WORDMARK_VIEWBOX.height}`}
          fill="none"
        >
          {WORDMARK_PATHS.map((d, i) => {
            const length = WORDMARK_PATH_LENGTHS[i];
            return (
              <AnimatedPath
                key={i}
                d={d}
                fill={color}
                stroke={color}
                strokeWidth={2}
                strokeDasharray={[length, length]}
                strokeDashoffset={progress.interpolate({ inputRange: [0, 1], outputRange: [length, 0] })}
              />
            );
          })}
        </Svg>
      </Animated.View>
    </View>
  );
}
