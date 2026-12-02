import React from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, touch } from '@/theme';

import { Txt } from './Txt';
import { Card, Touch } from './ui';
import { useAgStyles, useAg, type Ag } from '@/ag';

export type Party = { adults: number; children: number; rooms: number };

const LIMITS = {
  adults: { min: 1, max: 16 },
  children: { min: 0, max: 8 },
  rooms: { min: 1, max: 6 },
} as const;

/** Adults / children / rooms steppers, with rooms kept plausible for the party. */
export function GuestPicker({
  value,
  onChange,
  hideRooms,
}: {
  value: Party;
  onChange: (next: Party) => void;
  /** For screens that plan a party, not a booking — the number of rooms means nothing there. */
  hideRooms?: boolean;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const set = (key: keyof Party, next: number) => {
    const { min, max } = LIMITS[key];
    const clamped = Math.max(min, Math.min(max, next));
    const draft: Party = { ...value, [key]: clamped };
    // A room can't sleep more than four adults, and rooms shouldn't outnumber
    // the adults who'd sleep in them.
    if (key === 'adults') draft.rooms = Math.max(draft.rooms, Math.ceil(clamped / 4));
    if (key === 'rooms') draft.adults = Math.max(draft.adults, clamped);
    onChange(draft);
  };

  const allRows: { key: keyof Party; label: string; meta: string }[] = [
    { key: 'adults', label: 'Adults', meta: '13 years and above' },
    { key: 'children', label: 'Children', meta: 'Under 13' },
    { key: 'rooms', label: 'Rooms', meta: 'Up to 4 adults per room' },
  ];
  const rows = hideRooms ? allRows.filter((r) => r.key !== 'rooms') : allRows;

  return (
    <View style={{ gap: 10 }}>
      {rows.map((row) => (
        <Card key={row.key} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Txt font="bodyBold" size={13.5}>
              {row.label}
            </Txt>
            <Txt size={11.5} color={c.inkFaint} style={{ marginTop: 1 }}>
              {row.meta}
            </Txt>
          </View>
          <View style={styles.stepper}>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={`Fewer ${row.label.toLowerCase()}`}
              onPress={() => set(row.key, value[row.key] - 1)}
              style={[styles.btn, styles.btnIdle]}
            >
              <Txt font="bodyBold" size={16} color={c.inkFaint}>
                −
              </Txt>
            </Touch>
            <Txt font="bodyBold" size={14} center style={styles.count}>
              {value[row.key]}
            </Txt>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={`More ${row.label.toLowerCase()}`}
              onPress={() => set(row.key, value[row.key] + 1)}
              style={[styles.btn, { backgroundColor: c.r }]}
            >
              <Txt font="bodyBold" size={16} color={c.onR}>
                +
              </Txt>
            </Touch>
          </View>
        </Card>
      ))}
    </View>
  );
}

/** "2 adults · 1 room" — the summary the search bar shows when collapsed. */
export function partyLabel(p: Party): string {
  const bits = [`${p.adults} adult${p.adults > 1 ? 's' : ''}`];
  if (p.children > 0) bits.push(`${p.children} child${p.children > 1 ? 'ren' : ''}`);
  bits.push(`${p.rooms} room${p.rooms > 1 ? 's' : ''}`);
  return bits.join(' · ');
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.cardXs,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  btn: { width: touch, height: touch, borderRadius: touch / 2, alignItems: 'center', justifyContent: 'center' },
  btnIdle: { borderWidth: 1.5, borderColor: c.outline },
  count: { minWidth: 26 },
});
