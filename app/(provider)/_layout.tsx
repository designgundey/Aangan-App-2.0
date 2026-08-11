import { Tabs } from 'expo-router';
import React from 'react';

import { AppTabBar, type TabItem } from '@/components';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, useLayout } from '@/theme';

/**
 * Provider tab bar. The design gives homestay, driver and shop dashboards
 * different second/third tabs, so labels and icons switch with the role while
 * the underlying routes stay the same.
 */
export default function ProviderLayout() {
  const { t } = useI18n();
  const { state } = useStore();
  const { isWide } = useLayout();
  const role = state.provider?.role ?? 'homestay';

  const middle: Record<string, [TabItem, TabItem]> = {
    homestay: [
      { name: 'bookings', icon: '📅', label: t('navBookings') },
      { name: 'listing', icon: '🏠', label: t('navListing') },
    ],
    driver: [
      { name: 'bookings', icon: '🚕', label: t('navMyTrips') },
      { name: 'listing', icon: '＋', label: t('navPostTrip') },
    ],
    cafe: [
      { name: 'bookings', icon: '🎟', label: t('navDeals') },
      { name: 'listing', icon: '☕', label: t('navListing') },
    ],
    shop: [
      { name: 'bookings', icon: '🎟', label: t('navDeals') },
      { name: 'listing', icon: '🧶', label: t('navListing') },
    ],
    guide: [
      { name: 'bookings', icon: '📅', label: t('navBookings') },
      { name: 'listing', icon: '🌿', label: t('navListing') },
    ],
  };

  const items: TabItem[] = [
    { name: 'dashboard', icon: '▤', label: t('navDashboard') },
    ...(middle[role] ?? middle.homestay),
    { name: 'chats', icon: '💬', label: t('navChats') },
    { name: 'account', icon: '👤', label: t('navProfile') },
  ];

  // On wide screens the site header in the root layout carries these
  // destinations instead, so the tab bar stands down.
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
      tabBar={(props) => (isWide ? null : <AppTabBar {...props} items={items} />)}
    >
      {items.map((item) => (
        <Tabs.Screen key={item.name} name={item.name} options={{ title: item.label }} />
      ))}
    </Tabs>
  );
}
