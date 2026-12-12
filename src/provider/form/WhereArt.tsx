import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useAg } from '@/ag';

import { WHERE_INK, WHERE_PIN, WHERE_TRAIL, WHERE_VIEWBOX } from './whereArtPaths';

const { width: VW, height: VH } = WHERE_VIEWBOX;

/**
 * The host onboarding's "Show your location" picture: a home on a hill at the end of a winding
 * path, all SVG so it takes the theme's colours. The drawing is in the ink colour, the dotted trail
 * and the pin in the accent (each theme colour, light and dark). The pin blinks and bobs over the
 * roof, so the eye goes to "this is where you are"; held still when Reduce motion is on.
 */
export function WhereArt() {
  const { c } = useAg();
  const beat = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!live || still) return;
      const native = Platform.OS !== 'web';
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(beat, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
          Animated.timing(beat, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        ]),
      );
      loop.start();
    });
    return () => {
      live = false;
      loop?.stop();
    };
  }, [beat]);

  // A mild blink (full, then 60%) and a small hop up as it fades.
  const opacity = beat.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] });
  const hop = beat.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });

  return (
    <View style={s.wrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="wz-place-art">
      <Svg width="100%" height="100%" viewBox={`0 0 ${VW} ${VH}`}>
        <Path d={WHERE_INK} fill={c.inkStrong} fillRule="evenodd" />
        <Path d={WHERE_TRAIL} fill={c.r} fillRule="evenodd" />
      </Svg>
      <Animated.View style={[s.pin, { opacity, transform: [{ translateY: hop }] }]}>
        {/* A teardrop pin with a round hole, in the accent. */}
        <Svg width="100%" height="100%" viewBox="0 0 136 188">
          <Path
            fillRule="evenodd"
            fill={c.r}
            d="M68 184 C40 140 6 110 6 68 A62 62 0 1 1 130 68 C130 110 96 140 68 184 Z M68 44 A22 22 0 1 0 68.01 44 Z"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const pct = (v: number, of: number) => `${(v / of) * 100}%` as const;

const s = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 400, alignSelf: 'center', aspectRatio: VW / VH },
  pin: {
    position: 'absolute',
    left: pct(WHERE_PIN.x, VW),
    top: pct(WHERE_PIN.y, VH),
    width: pct(WHERE_PIN.width, VW),
    height: pct(WHERE_PIN.height, VH),
  },
});
