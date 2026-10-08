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
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors } from '@/theme';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** How much of the outline the travelling highlight covers, as a share of its length. */
const GLOW_SHARE = 0.22;
/** One full lap of the highlight, in ms. */
const LAP_MS = 3600;

/**
 * A pill with an animated gradient border, for the hero's CTAs.
 *
 * The border is drawn as an SVG outline: a green gradient stroke with a light highlight that
 * travels round it. Only the outline is painted, so the pill's inner fill can stay translucent
 * (80% by default) without any of the animation showing through it. Under reduce motion the
 * highlight is left out and the gradient outline stays still.
 */
export function GradientBorder({
  children,
  radius = 34,
  width = 1.5,
  fill = 'rgba(8,26,14,0.80)',
  style,
  innerStyle,
}: {
  children: React.ReactNode;
  radius?: number;
  width?: number;
  /** The inner fill. 80% opacity by default, so the hero shows faintly through. */
  fill?: string;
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

  // The stroke is centred on the rect's edge, so the rect is inset by half the stroke width to
  // keep the whole line inside the pill.
  let geometry: { rw: number; rh: number; r: number; perimeter: number } | null = null;
  if (size) {
    const rw = size.w - width;
    const rh = size.h - width;
    const r = Math.max(0, Math.min(radius - width / 2, rw / 2, rh / 2));
    geometry = { rw, rh, r, perimeter: 2 * (rw + rh) - 8 * r + 2 * Math.PI * r };
  }

  return (
    <View style={[{ borderRadius: radius, padding: width }, style]} onLayout={onLayout}>
      {geometry ? (
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="cta-border" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={colors.ctaFrom} />
              <Stop offset="1" stopColor={colors.ctaTo} />
            </LinearGradient>
          </Defs>
          <Rect
            x={width / 2}
            y={width / 2}
            width={geometry.rw}
            height={geometry.rh}
            rx={geometry.r}
            ry={geometry.r}
            fill="none"
            stroke="url(#cta-border)"
            strokeWidth={width}
          />
          {still ? null : Platform.OS === 'web' ? (
            // react-native-web forwards Animated's internal `collapsable={false}` to the SVG
            // DOM node, producing a console error. Keep a static highlight on web; the native
            // build retains the travelling animation.
            <Rect
              x={width / 2}
              y={width / 2}
              width={geometry.rw}
              height={geometry.rh}
              rx={geometry.r}
              ry={geometry.r}
              fill="none"
              stroke="#E8F9EF"
              strokeWidth={width + 0.5}
              strokeLinecap="round"
              strokeDasharray={[geometry.perimeter * GLOW_SHARE, geometry.perimeter * (1 - GLOW_SHARE)]}
              strokeDashoffset={0}
            />
          ) : (
            <AnimatedRect
              x={width / 2}
              y={width / 2}
              width={geometry.rw}
              height={geometry.rh}
              rx={geometry.r}
              ry={geometry.r}
              fill="none"
              stroke="#E8F9EF"
              strokeWidth={width + 0.5}
              strokeLinecap="round"
              strokeDasharray={[geometry.perimeter * GLOW_SHARE, geometry.perimeter * (1 - GLOW_SHARE)]}
              strokeDashoffset={lap.interpolate({ inputRange: [0, 1], outputRange: [0, -geometry.perimeter] })}
            />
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
