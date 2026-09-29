import { User } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/theme';

import { Txt } from './Txt';

/**
 * The user's profile photo, round.
 *
 * Falls back to their initial, and to a person glyph when there is no name yet, so a new
 * account never shows an empty circle. A photo that fails to load (a deleted object, no
 * network) drops to the same fallback instead of leaving a blank disc.
 */
export function Avatar({
  uri,
  letter,
  size = 56,
  style,
}: {
  uri?: string | null;
  letter?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [failed, setFailed] = useState(false);
  // A new photo gets a fresh chance to load.
  useEffect(() => setFailed(false), [uri]);

  const circle = { width: size, height: size, borderRadius: size / 2 };
  const showPhoto = !!uri && !failed;

  return (
    <View style={[styles.base, circle, style]}>
      {showPhoto ? (
        <Image
          source={{ uri }}
          style={circle}
          onError={() => setFailed(true)}
          accessibilityIgnoresInvertColors
        />
      ) : letter ? (
        <Txt font="displayBold" size={Math.round(size * 0.38)} color={colors.cream}>
          {letter}
        </Txt>
      ) : (
        <User size={Math.round(size * 0.46)} color={colors.cream} weight="bold" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
