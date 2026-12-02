import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Rect } from 'react-native-svg';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** One full lap of the streak, in ms — the website's `orbit-border` runs 3.5s. */
const LAP_MS = 3500;
/** The white head of the streak and its gold tail, as shares of the outline's length. */
const HEAD_SHARE = 0.05;
const TAIL_SHARE = 0.16;

/**
 * The website's "border light" (frontend/src/index.css `.border-light`): a short white streak
 * with a faint gold tail orbiting a pill's thin border, in a loop.
 *
 * The border is an SVG outline, so only the line is painted and the pill's fill can stay
 * translucent. Under reduce motion the streak is left out and the plain border stays, as the
 * website does under prefers-reduced-motion.
 */
export function GradientBorder({
  children,
  radius = 34,
  width = 1.5,
  fill = 'rgba(0,0,0,0.55)',
  border = 'rgba(255,255,255,0.18)',
  style,
  innerStyle,
}: {
  children: React.ReactNode;
  radius?: number;
  width?: number;
  /** The inner fill, translucent so the hero shows through. */
  fill?: string;
  /** The resting border colour under the streak. */
  border?: string;
  style?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
}) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [still, setStill] = useState(false);
  const lap = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => !cancelled && setStill(reduce))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!size || still) return;
    lap.setValue(0);
    // strokeDashoffset is an SVG prop, which the native driver cannot animate.
    const loop = Animated.loop(
      Animated.timing(lap, { toValue: 1, duration: LAP_MS, easing: Easing.linear, useNativeDriver: false }),
    );
    loop.start();
    return () => loop.stop();
  }, [size, still, lap]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    if (!size || Math.abs(size.w - w) > 0.5 || Math.abs(size.h - h) > 0.5) setSize({ w, h });
  };

  // The stroke is centred on the rect's edge, so the rect is inset by half the stroke width.
  let g: { rw: number; rh: number; r: number; p: number } | null = null;
  if (size) {
    const rw = size.w - width;
    const rh = size.h - width;
    const r = Math.max(0, Math.min(radius - width / 2, rw / 2, rh / 2));
    g = { rw, rh, r, p: 2 * (rw + rh) - 8 * r + 2 * Math.PI * r };
  }

  const rect = g
    ? { x: width / 2, y: width / 2, width: g.rw, height: g.rh, rx: g.r, ry: g.r, fill: 'none' as const }
    : null;
  // The tail starts behind the head, so both move as one streak with the white at the front.
  const offset = (lead: number) =>
    g ? lap.interpolate({ inputRange: [0, 1], outputRange: [-lead, -lead - g.p] }) : 0;

  return (
    <View style={[{ borderRadius: radius, padding: width }, style]} onLayout={onLayout}>
      {g && rect ? (
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Rect {...rect} stroke={border} strokeWidth={width} />
          {still ? null : Platform.OS === 'web' ? (
            // react-native-web forwards Animated's `collapsable={false}` to the SVG node and logs
            // an error, so the web preview keeps a still streak.
            <Rect
              {...rect}
              stroke="#FFFFFF" // the white streak: this border only runs over the photo hero
              strokeWidth={width + 0.5}
              strokeLinecap="round"
              strokeDasharray={[g.p * HEAD_SHARE, g.p * (1 - HEAD_SHARE)]}
            />
          ) : (
            <>
              <AnimatedRect
                {...rect}
                stroke="rgba(240,185,11,0.4)"
                strokeWidth={width + 0.5}
                strokeLinecap="round"
                strokeDasharray={[g.p * TAIL_SHARE, g.p * (1 - TAIL_SHARE)]}
                strokeDashoffset={offset(0)}
              />
              <AnimatedRect
                {...rect}
                stroke="#FFFFFF" // the white streak, over the photo hero
                strokeWidth={width + 0.5}
                strokeLinecap="round"
                strokeDasharray={[g.p * HEAD_SHARE, g.p * (1 - HEAD_SHARE)]}
                strokeDashoffset={offset(g.p * (TAIL_SHARE - HEAD_SHARE))}
              />
            </>
          )}
        </Svg>
      ) : null}
      <View style={[styles.inner, { borderRadius: radius - width, backgroundColor: fill }, innerStyle]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // flexGrow, not flex: 1, so the pill keeps its content height inside a column.
  inner: { flexGrow: 1 },
});
