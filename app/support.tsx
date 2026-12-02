import { Redirect, useLocalSearchParams } from 'expo-router';
import React from 'react';

/**
 * The website's /support is the aangan pass (pages/Support.tsx): the invitation and payment for
 * someone without it, their membership card for someone with it. The app has that screen at /pass
 * (and the card in Account), so an /support link lands there, keeping where they were headed.
 */
export default function SupportRedirect() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  // Only an in-app path, as the website only accepts a same-origin one.
  const safe = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : null;
  return <Redirect href={(safe ? `/pass?next=${encodeURIComponent(safe)}` : '/pass') as never} />;
}
