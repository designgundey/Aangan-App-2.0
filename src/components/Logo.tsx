import React from 'react';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';

/**
 * The 1 Darjeeling mark.
 *
 * One definition, the way `frontend/src/components/Logo.tsx` is one definition on the website —
 * so the asset, its sizing and its accessibility behaviour live here rather than being redrawn
 * per screen. The app previously lettered "1D" into a rounded tile in four places, which was a
 * placeholder: the brand is the porcupine, and it is what the website ships.
 *
 * Decorative by default. Every surface that shows it also carries the name as adjacent text, so
 * a non-empty label would have a screen reader announce the brand twice. Pass `label` where the
 * mark stands alone.
 */
export function Logo({
  size = 56,
  /** Draws the mark on the brand green plate, as the app icon does. */
  plate = false,
  label,
  style,
}: {
  size?: number;
  plate?: boolean;
  label?: string;
  style?: ViewStyle;
}) {
  // The artwork carries its own white outline and a little breathing room, so on a plate it is
  // inset rather than filling the tile edge to edge.
  const inset = plate ? Math.round(size * 0.12) : 0;

  return (
    <View
      style={[
        styles.wrap,
        { width: size, height: size },
        plate && { backgroundColor: BRAND_GREEN, borderRadius: Math.round(size * 0.3) },
        style,
      ]}
    >
      <Image
        source={require('../../assets/logo-mark.png')}
        accessibilityLabel={label}
        accessibilityRole={label ? 'image' : 'none'}
        resizeMode="contain"
        style={{ width: size - inset * 2, height: size - inset * 2 }}
      />
    </View>
  );
}

/** Matches the website's PWA icon, and the app's own `colors.green`. */
const BRAND_GREEN = '#2C5E3B';

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
