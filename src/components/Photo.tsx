import React, { useState } from 'react';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';

import { colors } from '@/theme';

import { Placeholder } from './Placeholder';

/**
 * A listing photo. Renders the real image when the backend supplied a URL and
 * falls back to the design's striped placeholder otherwise — including when the
 * URL is there but fails to load, so a dead CDN link never leaves a blank box.
 */
export function Photo({
  uri,
  label,
  height,
  width,
  radius = 0,
  style,
}: {
  uri?: string;
  /** Describes the shot; also the placeholder caption when there's no image. */
  label?: string;
  height: number;
  width?: number | `${number}%`;
  radius?: number;
  style?: ViewStyle;
}) {
  const [failed, setFailed] = useState(false);

  if (!uri || failed) {
    return (
      <Placeholder label={label} height={height} width={width} radius={radius} style={style} />
    );
  }

  return (
    <View
      style={[
        styles.frame,
        { height, borderRadius: radius },
        width != null ? { width } : { alignSelf: 'stretch' },
        style,
      ]}
    >
      <Image
        source={{ uri }}
        accessibilityLabel={label}
        resizeMode="cover"
        onError={() => setFailed(true)}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: colors.phB },
});
