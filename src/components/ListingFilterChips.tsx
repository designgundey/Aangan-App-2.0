import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { type Ag, useAg, useAgStyles } from '@/ag';
import { touch } from '@/theme';
import { Touch } from './ui';
import { Txt } from './Txt';

type Item = { id?: string; title?: string; type?: string };

/**
 * "All listings" and one chip per listing, for a host with more than one: the figures and the
 * bookings below follow the chosen listing (website: ProviderDashboard "Choose a listing to manage").
 * Renders nothing for a host with a single listing, as the website does.
 */
export function ListingFilterChips({ listings, value, onChange, allLabel, testID = 'listing-filter' }: {
  listings: Item[];
  value: string | null;
  onChange: (id: string | null) => void;
  allLabel: string;
  testID?: string;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const real = listings.filter((l): l is Required<Pick<Item, 'id'>> & Item => !!l.id);
  if (real.length <= 1) return null;
  const chip = (id: string | null, label: string) => {
    const on = value === id;
    return (
      <Touch
        key={id ?? 'all'}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        onPress={() => onChange(id)}
        style={[styles.chip, on && styles.chipOn]}
        testID={`${testID}-${id ?? 'all'}`}
      >
        <Txt font="bodyBold" size={12} color={on ? c.page : c.inkStrong} numberOfLines={1}>
          {label}
        </Txt>
      </Touch>
    );
  };
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityLabel="Choose a listing"
      testID={testID}
    >
      {chip(null, allLabel)}
      {real.map((l) => chip(l.id, `${l.title ?? ''}${l.type ? ` · ${l.type}` : ''}`))}
    </ScrollView>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  row: { gap: 8, paddingVertical: 2 },
  chip: {
    maxWidth: 260,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.surface,
    minHeight: touch,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: c.inkStrong, borderColor: c.inkStrong },
});
