import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ORNAMENTS, type OrnamentPiece } from './ornaments';

/**
 * An ornamental frame drawn over a box (the Freepik frame set, top row's first two: `scroll` and
 * `leaf`). The corner and mid-edge ornaments keep their shape at any box size: the four corners are
 * one piece mirrored, the edge middles sit centred on each side, and the gaps between stay open,
 * as in the original. It draws nothing the box needs to lay out around: give the box padding.
 */
export function OrnateFrame({ variant, color, scale = 0.7, inset = 6 }: {
  variant: 'scroll' | 'leaf';
  color: string;
  /** Pixels per unit of the source art (frame 1's corner is 64 units: 45 px at 0.7). */
  scale?: number;
  /** How far in from the box's edge the frame sits. */
  inset?: number;
}) {
  const o = ORNAMENTS[variant];
  const s = scale;
  // Where the edge middles sit relative to the corner's outer edge, so they line up with its arms.
  const topOff = (o.top.y - o.corner.y) * s;
  const sideOff = (o.side.x - o.corner.x) * s;

  const piece = (pc: OrnamentPiece, style: ViewStyle, flipX = false, flipY = false) => (
    <Svg
      width={pc.w * s}
      height={pc.h * s}
      viewBox={`${pc.x} ${pc.y} ${pc.w} ${pc.h}`}
      style={[
        { position: 'absolute' },
        style,
        flipX || flipY ? { transform: [{ scaleX: flipX ? -1 : 1 }, { scaleY: flipY ? -1 : 1 }] } : null,
      ]}
    >
      {pc.d.map((d, i) => <Path key={i} d={d} fill={color} />)}
    </Svg>
  );

  const tw = o.top.w * s;
  const sh = o.side.h * s;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {piece(o.corner, { left: inset, top: inset })}
      {piece(o.corner, { right: inset, top: inset }, true)}
      {piece(o.corner, { left: inset, bottom: inset }, false, true)}
      {piece(o.corner, { right: inset, bottom: inset }, true, true)}
      {piece(o.top, { top: inset + topOff, left: '50%', marginLeft: -tw / 2 })}
      {piece(o.top, { bottom: inset + topOff, left: '50%', marginLeft: -tw / 2 }, false, true)}
      {piece(o.side, { left: inset + sideOff, top: '50%', marginTop: -sh / 2 })}
      {piece(o.side, { right: inset + sideOff, top: '50%', marginTop: -sh / 2 }, true)}
    </View>
  );
}
