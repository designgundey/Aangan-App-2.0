import React from 'react';
import { type Ag, useAg, useAgStyles } from '@/ag/ThemeProvider';
import { StyleSheet, View, type ViewStyle } from 'react-native';


import { Txt } from './Txt';

const STRIPE = 11;

/**
 * The diagonally-striped photo placeholder from the design (`.ph`).
 * Swap these for <Image> once real photography lands — the `label` prop
 * documents what shot belongs in each slot.
 */
export function Placeholder({
  label,
  height,
  width,
  radius = 0,
  style,
}: {
  label?: string;
  height: number;
  width?: number | `${number}%`;
  radius?: number;
  style?: ViewStyle;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const diagonal = Math.ceil(
    Math.sqrt(height * height + (typeof width === 'number' ? width * width : 420 * 420))
  );
  const count = Math.ceil((diagonal * 2) / STRIPE);
  // Below this the box is a thumbnail or avatar, not a photo slot.
  const shortSide = typeof width === 'number' ? Math.min(height, width) : height;
  const small = shortSide < 72;

  return (
    <View
      style={[
        styles.base,
        { height, borderRadius: radius },
        width != null ? { width } : { alignSelf: 'stretch' },
        style,
      ]}
    >
      <View style={[StyleSheet.absoluteFill, styles.stripeLayer]} pointerEvents="none">
        <View style={[styles.rotor, { width: diagonal * 2, height: diagonal * 2 }]}>
          {Array.from({ length: count }).map((_, i) => (
            <View key={i} style={[styles.stripe, { width: STRIPE }]} />
          ))}
        </View>
      </View>
      {label && small ? (
        // A caption does not fit in an avatar-sized box: the full title wrapped to one letter per
        // line and was clipped. The initial says as much as the box can.
        <Txt font="bodyBold" size={Math.max(11, Math.round(shortSide * 0.45))} color={c.inkMuted}>
          {label.trim().charAt(0).toUpperCase()}
        </Txt>
      ) : label ? (
        <View style={styles.chip}>
          <Txt mono size={10} color={c.inkMuted}>
            {label}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  base: {
    backgroundColor: c.soft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  stripeLayer: { alignItems: 'center', justifyContent: 'center' },
  rotor: {
    flexDirection: 'row',
    transform: [{ rotate: '45deg' }],
  },
  stripe: {
    height: '100%',
    backgroundColor: c.creme2,
    marginRight: STRIPE,
  },
  chip: {
    backgroundColor: c.surface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    maxWidth: '86%',
  },
});
