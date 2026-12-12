import { CaretDown } from 'phosphor-react-native/src/icons/CaretDown';
import { CaretUp } from 'phosphor-react-native/src/icons/CaretUp';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { PointsRow } from '@/lib/pointsRules';

import { Txt } from './Txt';
import { Touch } from './ui';
import { touch } from '@/theme';

/** A "How points work" toggle with the list under it (rows from lib/pointsRules.ts). */
export function PointsRules({ rows, color, testID }: { rows: PointsRow[]; color: string; testID?: string }) {
  const [open, setOpen] = useState(false);
  if (!rows.length) return null;
  const Caret = open ? CaretUp : CaretDown;
  return (
    <View style={{ marginTop: 8 }} testID={testID}>
      <Touch onPress={() => setOpen((o) => !o)} style={styles.toggle} testID={testID ? `${testID}-toggle` : undefined}>
        <Txt font="bodyBold" size={12} color={color}>How points work</Txt>
        <Caret size={12} color={color} weight="bold" />
      </Touch>
      {open &&
        rows.map((r) => (
          <View key={r.label} style={[styles.row, { borderTopColor: color + '33' }]}>
            <Txt size={12} color={color} style={{ flex: 1 }}>
              <Txt font="bodyBold" size={12} color={color}>+{r.points}</Txt> {r.label}
            </Txt>
            {r.earned !== undefined && (
              <Txt font="bodyBold" size={12} color={color}>{r.earned.toLocaleString('en-IN')}</Txt>
            )}
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 2, minHeight: touch },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 5, marginTop: 5 },
});
