import * as Haptics from 'expo-haptics';
import React from 'react';
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

/**
 * The pressable every primitive is built on: a light haptic tick, as the app's Touch, and a style
 * that may depend on the pressed state. With a plain style it eases to 85% while held; the buttons
 * draw the website's own colour wash instead (primitives.tsx).
 */
export function Press({
  style,
  onPress,
  haptic = true,
  ...rest
}: Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  haptic?: boolean;
}) {
  return (
    <Pressable
      {...rest}
      onPress={(e) => {
        if (haptic && Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress?.(e);
      }}
      style={typeof style === 'function' ? style : ({ pressed }) => [style, pressed && { opacity: 0.85 }]}
    />
  );
}
