import * as Haptics from 'expo-haptics';
import React, { useRef, useState } from 'react';
import { Animated, Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { useReducedMotion } from '@/lib/useReducedMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** How far a pressed thing eases down, and the spring it comes back on. */
const PRESSED_SCALE = 0.97;

/**
 * The pressable every primitive is built on, with the app's micro-interactions: a light haptic tick
 * (phones), a small spring down while held and back on release (held still for Reduce motion), and a
 * style that may depend on the pressed state. With a plain style it also eases to 85% while held.
 * `scale={false}` turns the spring off (wide surfaces, things inside a scroller that should not move).
 */
export function Press({
  style,
  onPress,
  onPressIn,
  onPressOut,
  haptic = true,
  scale = true,
  ...rest
}: Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  haptic?: boolean;
  scale?: boolean;
}) {
  const still = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const s = useRef(new Animated.Value(1)).current;
  const springTo = (to: number) => {
    if (!scale || still || rest.disabled) return;
    Animated.spring(s, { toValue: to, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: to === 1 ? 6 : 0 }).start();
  };

  const own = typeof style === 'function' ? style({ pressed }) : [style, pressed && { opacity: 0.85 }];
  // Web: the animated wrapper hands props straight to the page, where the phone-only "hide from screen
  // readers" props are unknown; they become the web's own aria-hidden instead.
  const { accessibilityElementsHidden, importantForAccessibility, ...pass } = rest;
  const hidden = Platform.OS === 'web'
    ? (accessibilityElementsHidden || importantForAccessibility === 'no-hide-descendants' ? { 'aria-hidden': true } : {})
    : { accessibilityElementsHidden, importantForAccessibility };
  return (
    <AnimatedPressable
      {...pass}
      {...hidden}
      onPressIn={(e) => {
        setPressed(true);
        springTo(PRESSED_SCALE);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        springTo(1);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic && Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress?.(e);
      }}
      style={[own, scale && !still ? { transform: [{ scale: s }] } : null]}
    />
  );
}
