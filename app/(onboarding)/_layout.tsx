import { Stack } from 'expo-router';
import React from 'react';

import { useAg } from '@/ag';

export default function OnboardingLayout() {
  const { c } = useAg();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: c.page },
      }}
    />
  );
}
