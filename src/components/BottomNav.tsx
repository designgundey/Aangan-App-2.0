import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { router, usePathname } from 'expo-router';
import { House, ImagesSquare, SquaresFour, Storefront, Ticket, User } from 'phosphor-react-native';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors } from '@/theme';

import { Txt } from './Txt';

/**
 * The site's mobile bottom bar (frontend/src/components/BottomNav.tsx), rebuilt
 * for the app.
 *
 * Deliberately *not* an expo-router `Tabs` tab bar. Three of the four slots
 * can't be sibling routes in one tab group: Categories is not a route at all
 * (it opens a sheet), and the other two change destination with the signed-in
 * role and redirect to sign-in when signed out. So this is a plain overlay that
 * pushes routes, mounted above the `Stack` in app/_layout.tsx — the mirror of
 * `SiteHeader`, which renders on wide screens where this one stands down.
 *
 * The trade-off is that switching "tabs" is a stack push, so a screen's scroll
 * position is not preserved the way a native tab navigator would preserve it.
 * That matches the site, which has the same behaviour.
 *
 * The Categories sheet's open state is owned by the caller, which renders
 * `CategorySheet` itself. The sheet fills the screen with absolute insets, so
 * it must be a sibling of whatever wraps this bar (app/_layout.tsx animates it
 * in a bar-sized view) — rendered in here, it would be clipped to the bar.
 */
export function BottomNav({
  typeOpen,
  setTypeOpen,
}: {
  typeOpen: boolean;
  setTypeOpen: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const { t } = useI18n();
  const { state } = useStore();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  const isProvider = state.mode === 'provider';
  const signedIn = state.signedIn;

  const go = (target: string, next: string) => {
    setTypeOpen(false);
    router.navigate((signedIn ? target : `/(onboarding)/login?next=${encodeURIComponent(next)}`) as never);
  };

  /**
   * Which route each tab *stands for*, kept separate from where it *sends* you.
   *
   * While signed out, Trips and Account both send you to the sign-in screen. If
   * "active" were derived from the destination, both would light up at once on
   * that screen and neither would be where you are. Matching on what the tab
   * represents means sign-in belongs to no tab and none highlight, which is
   * honest — it isn't one of the four places this bar goes.
   */
  const tripsTarget = isProvider ? '/provider/listings' : '/trips';
  // Profile is one hub for both sides — its Traveller / Host switch reaches the dashboard.
  const accountTarget = '/profile';

  // The sheet is the current context while it's open, so it owns the highlight
  // outright — otherwise Home and Categories would both read as selected.
  const activeFor = (routes: string[]) => !typeOpen && routes.some((r) => pathname.startsWith(r));

  const homeActive = activeFor(['/(tourist)/home', '/home']);
  const tripsActive = activeFor([tripsTarget]);
  const accountActive = activeFor(['/profile', '/account', '/edit-profile']);
  // The host feed, a tab of its own like an Instagram feed. Anyone can read it, signed in or not.
  const feedActive = activeFor(['/feed']);

  const tint = (active: boolean) => (active ? colors.green : colors.inkSoft);

  const tap = (fn: () => void) => () => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    fn();
  };

  const Container = Platform.OS === 'web' ? View : BlurView;
  const containerProps = Platform.OS === 'web' ? {} : ({ intensity: 24, tint: 'light' } as const);

  return (
    <>
      <Container
        {...(containerProps as object)}
        style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}
      >
        <Tab
          label={t('navHome')}
          active={homeActive}
          onPress={tap(() => {
            setTypeOpen(false);
            router.navigate('/(tourist)/home' as never);
          })}
          icon={<House size={20} weight={homeActive ? 'bold' : 'regular'} color={tint(homeActive)} />}
        />

        <Tab
          label={isProvider ? t('navMyListings') : t('navMyTrips')}
          active={tripsActive}
          onPress={tap(() => go(tripsTarget, tripsTarget))}
          icon={
            isProvider ? (
              <Storefront size={20} weight={tripsActive ? 'bold' : 'regular'} color={tint(tripsActive)} />
            ) : (
              <Ticket size={20} weight={tripsActive ? 'bold' : 'regular'} color={tint(tripsActive)} />
            )
          }
        />

        <Tab
          label={t('navFeed')}
          active={feedActive}
          onPress={tap(() => {
            setTypeOpen(false);
            router.navigate('/feed' as never);
          })}
          icon={<ImagesSquare size={20} weight={feedActive ? 'bold' : 'regular'} color={tint(feedActive)} />}
        />

        <Tab
          label={t('navCategories')}
          active={typeOpen}
          onPress={tap(() => setTypeOpen((v) => !v))}
          accessibilityRole="button"
          expanded={typeOpen}
          icon={<SquaresFour size={20} weight={typeOpen ? 'bold' : 'regular'} color={tint(typeOpen)} />}
        />

        <Tab
          label={t('navProfile')}
          active={accountActive}
          onPress={tap(() => go(accountTarget, accountTarget))}
          icon={<User size={20} weight={accountActive ? 'bold' : 'regular'} color={tint(accountActive)} />}
        />
      </Container>
    </>
  );
}

function Tab({
  label,
  icon,
  active,
  onPress,
  accessibilityRole = 'tab',
  expanded,
}: {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onPress: () => void;
  accessibilityRole?: 'tab' | 'button';
  expanded?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected: active, expanded }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
    >
      {icon}
      <Txt
        font={active ? 'displayBlack' : 'bodyBold'}
        size={10}
        color={active ? colors.green : colors.inkSoft}
        center
        numberOfLines={1}
      >
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 10,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: 'rgba(255,255,255,0.95)',
    // The site casts a soft shadow upward from the bar.
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  // Four equal columns, as the site's `grid-cols-4`.
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 2 },
  pressed: { opacity: 0.6, transform: [{ scale: 0.95 }] },
  caret: { position: 'absolute', top: -9, left: 0, right: 0, alignItems: 'center' },
  caretOpen: { transform: [{ rotate: '180deg' }] },
});
