import { Stack } from 'expo-router';
import React from 'react';

import { useAg } from '@/ag';

/**
 * Tourist routes.
 *
 * This was a five-destination `Tabs` navigator (Home / Stays / Rides / Nature /
 * Culture). The site has no such tabs: below `lg` it navigates with a four-slot
 * bar whose third slot opens a category sheet rather than going anywhere, and
 * whose other slots point at routes outside this group. None of that fits a tab
 * navigator, so the bar now lives beside the root `Stack` in app/_layout.tsx and
 * this group is a plain stack.
 *
 * Stays, Rides, Nature and Culture are gone as destinations — the site reaches
 * the same listings through one generic category screen, which the sheet links
 * to.
 */
export default function TouristLayout() {
  const { c } = useAg();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: c.page },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="home" options={{ animation: 'fade' }} />
    </Stack>
  );
}
