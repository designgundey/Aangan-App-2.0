import { User } from 'phosphor-react-native/src/icons/User';
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';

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
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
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
        <Txt font="displayBold" size={Math.round(size * 0.38)} color={c.onR}>
          {letter}
        </Txt>
      ) : (
        <User size={Math.round(size * 0.46)} color={c.onR} weight="bold" />
      )}
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  base: {
    backgroundColor: c.r,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
