import { Stack } from 'expo-router';
import React from 'react';

import { useAg } from '@/ag';

/**
 * Provider routes.
 *
 * Was a five-destination `Tabs` navigator whose middle two slots changed icon
 * and label with the provider's role. The site has no provider tab bar: the
 * same four-slot bar serves both sides, swapping its second and fourth slots to
 * My Listings and the provider dashboard, and the dashboard carries its own
 * Bookings / Listings / Profile tabs inside the page. So this is a plain stack
 * and the bar lives beside the root `Stack` in app/_layout.tsx.
 *
 * The Chats tab is gone — the site has no in-app chat; a provider reaches a
 * guest through the call and WhatsApp actions on the booking itself.
 */
export default function ProviderLayout() {
  const { c } = useAg();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: c.page },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="dashboard" options={{ animation: 'fade' }} />
    </Stack>
  );
}
