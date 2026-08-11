import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme';

import { Txt } from './Txt';

export type TabItem = { name: string; icon: string; label: string };

/**
 * Structural subset of what expo-router hands a custom `tabBar`. Declared
 * locally so the component doesn't reach into the router's internal types.
 */
export type TabBarNavState = {
  index: number;
  routes: { key: string; name: string }[];
};

export type TabBarNavigation = {
  navigate: (name: never) => void;
  emit: (event: {
    type: 'tabPress';
    target: string;
    canPreventDefault: true;
  }) => { defaultPrevented: boolean };
};

/**
 * The frosted bottom nav from the design (`.nav` / `.navi`).
 * `dark` flips it for the Nature screen's ink background.
 */
export function AppTabBar({
  state,
  navigation,
  items,
  dark,
}: {
  state: TabBarNavState;
  navigation: TabBarNavigation;
  items: TabItem[];
  dark?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const activeName = state.routes[state.index]?.name;

  const Container = Platform.OS === 'web' ? View : BlurView;
  const containerProps =
    Platform.OS === 'web' ? {} : ({ intensity: 24, tint: dark ? 'dark' : 'light' } as const);

  return (
    <Container
      {...(containerProps as object)}
      style={[
        styles.bar,
        {
          paddingBottom: Math.max(insets.bottom, 12) + 6,
          backgroundColor: dark ? 'rgba(23,33,27,0.9)' : 'rgba(250,250,247,0.92)',
          borderTopColor: dark ? colors.onDarkLineSoft : colors.border,
        },
      ]}
    >
      {items.map((item) => {
        const focused = activeName === item.name;
        const tint = focused
          ? dark
            ? colors.lime
            : colors.green
          : dark
            ? colors.navInactiveDark
            : '#9A958A';

        return (
          <Pressable
            key={item.name}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={item.label}
            onPress={() => {
              if (Platform.OS !== 'web') {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }
              const event = navigation.emit({
                type: 'tabPress',
                target:
                  state.routes.find((r: { name: string }) => r.name === item.name)?.key ?? '',
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                navigation.navigate(item.name as never);
              }
            }}
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}
          >
            <Txt size={19} color={tint} style={styles.icon}>
              {item.icon}
            </Txt>
            <Txt font={focused ? 'bodyBold' : 'bodyMedium'} size={10.5} color={tint} center>
              {item.label}
            </Txt>
          </Pressable>
        );
      })}
    </Container>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 12,
    paddingHorizontal: 10,
    borderTopWidth: 1,
  },
  item: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minWidth: 56,
    paddingHorizontal: 2,
  },
  icon: { lineHeight: 23 },
});
