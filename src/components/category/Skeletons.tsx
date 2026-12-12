import React from 'react';
import { StyleSheet, View } from 'react-native';

import { type Ag, useAgStyles } from '@/ag';

/**
 * Loading shapes, as the website's components/skeletons.tsx: the outline of the cards that are on
 * their way, so the page does not jump when they land. Hidden from screen readers (the count line
 * says "Loading…").
 */

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

/** A ListRow: square photo, two lines. */
export function ListRowSkeleton() {
  const s = useAgStyles(makeStyles);
  return (
    <View style={[s.card, s.row]} {...hidden}>
      <View style={[s.block, { width: 104, height: 104, borderRadius: 14 }]} />
      <View style={{ flex: 1, gap: 8 }}>
        <View style={[s.block, s.line, { width: '70%' }]} />
        <View style={[s.block, s.line, { width: '45%' }]} />
        <View style={[s.block, s.line, { width: '30%' }]} />
      </View>
    </View>
  );
}

/** A two-across tile (stay or spot card). */
export function GridTileSkeleton() {
  const s = useAgStyles(makeStyles);
  return (
    <View style={[s.card, { flex: 1, gap: 8 }]} {...hidden}>
      <View style={[s.block, { aspectRatio: 1, borderRadius: 14 }]} />
      <View style={[s.block, s.line, { width: '75%' }]} />
      <View style={[s.block, s.line, { width: '50%' }]} />
    </View>
  );
}

/** Home's tall spot card. */
export function SpotTileSkeleton() {
  const s = useAgStyles(makeStyles);
  return <View style={[s.block, { flex: 1, aspectRatio: 3 / 4, borderRadius: 20 }]} {...hidden} />;
}

/** Home's wide stay card. */
export function StayTileSkeleton({ photoFirst }: { photoFirst?: boolean } = {}) {
  const s = useAgStyles(makeStyles);
  // Home's photo-first homestay card: a 4:3 photo block over two short lines and the price row.
  if (photoFirst) {
    return (
      <View style={[s.card, { gap: 10 }]} {...hidden}>
        <View style={[s.block, { width: '100%', aspectRatio: 4 / 3, borderRadius: 14 }]} />
        <View style={[s.block, s.line, { height: 18, width: '70%' }]} />
        <View style={[s.block, s.line, { width: '45%' }]} />
      </View>
    );
  }
  return (
    <View style={[s.card, s.row]} {...hidden}>
      <View style={[s.block, { width: '42%', aspectRatio: 1, borderRadius: 14 }]} />
      <View style={{ flex: 1, gap: 10 }}>
        <View style={[s.block, s.line, { height: 18, width: '80%' }]} />
        <View style={[s.block, s.line, { width: '55%' }]} />
        <View style={[s.block, s.line, { width: '40%' }]} />
      </View>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.surface, padding: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  block: { backgroundColor: c.creme2 },
  line: { height: 12, borderRadius: 6 },
});
