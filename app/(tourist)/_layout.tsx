import { Tabs } from 'expo-router';
import React from 'react';

import { AppTabBar, type TabItem } from '@/components';
import { useI18n } from '@/i18n';
import { colors, useLayout } from '@/theme';

/**
 * Tourist navigation. On a phone this is the design's five-destination bottom
 * `.nav`; from the tablet breakpoint up the tab bar is dropped and the same
 * destinations are served by the persistent site header in the root layout.
 *
 * Trips, Notifications and Profile are reached from the header row on Home
 * (the design swaps them into the nav per-screen, which a real tab bar can't
 * do) — and from the site header directly on wide screens.
 */
export default function TouristLayout() {
  const { t } = useI18n();
  const { isWide } = useLayout();

  const items: TabItem[] = [
    { name: 'home', icon: '⌂', label: t('navHome') },
    { name: 'stays', icon: '🏠', label: t('navStays') },
    { name: 'rides', icon: '🚕', label: t('navRides') },
    { name: 'nature', icon: '🌿', label: t('navNature') },
    { name: 'culture', icon: '▦', label: t('navCulture') },
  ];

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
      tabBar={(props) => {
        if (isWide) return null;
        const active = props.state.routes[props.state.index]?.name;
        return <AppTabBar {...props} items={items} dark={active === 'nature'} />;
      }}
    >
      {items.map((item) => (
        <Tabs.Screen key={item.name} name={item.name} options={{ title: item.label }} />
      ))}
    </Tabs>
  );
}
