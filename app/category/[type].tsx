import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import { Body, Screen, ScreenHeader, Txt } from '@/components';
import { colors } from '@/theme';

/**
 * The generic category listing screen — one screen behind all seven category
 * tiles and the browse-all card, as the site does it.
 *
 * Placeholder. Phase 1 only needed the navigation to land somewhere real;
 * the search field, filter sheet, quick-filter chips and two-column results
 * grid arrive in Phase 3, on top of `useListings(type)`.
 */
export default function CategoryScreen() {
  const { type } = useLocalSearchParams<{ type: string }>();

  return (
    <Screen>
      <ScreenHeader title={type === 'all' ? 'All listings' : String(type ?? '')} />
      <Body>
        <Txt color={colors.textMuted}>Listings for this category arrive in the next phase.</Txt>
      </Body>
    </Screen>
  );
}
