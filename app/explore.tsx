import { useRouter } from 'expo-router';
import React from 'react';

import { CategorySheet } from '@/components';

/** Explore: the category tiles as a page, reached from the bottom bar's Explore tab. */
export default function ExploreScreen() {
  const router = useRouter();
  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tourist)/home');
  };
  return <CategorySheet visible onClose={close} />;
}
