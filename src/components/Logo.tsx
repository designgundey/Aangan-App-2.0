import React from 'react';
import { Image, type ImageStyle } from 'react-native';

/**
 * The aangan mark: the same teal tile as the app icon and the website favicon
 * (`frontend/public/faviconappicon.svg`, rendered to `assets/logo-mark.png`).
 *
 * One definition, the way `frontend/src/components/Logo.tsx` is one definition on the website —
 * so the asset, its sizing and its accessibility behaviour live here rather than being redrawn
 * per screen. The artwork carries its own background and rounded corners, so it is drawn as-is.
 *
 * Decorative by default. Every surface that shows it also carries the name as adjacent text, so
 * a non-empty label would have a screen reader announce the brand twice. Pass `label` where the
 * mark stands alone.
 */
export function Logo({
  size = 56,
  label,
  style,
}: {
  size?: number;
  label?: string;
  style?: ImageStyle;
}) {
  return (
    <Image
      source={require('../../assets/logo-mark.png')}
      accessibilityLabel={label}
      accessibilityRole={label ? 'image' : 'none'}
      resizeMode="contain"
      style={[{ width: size, height: size }, style]}
    />
  );
}
