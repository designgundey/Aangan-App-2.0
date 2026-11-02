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

  // On the business side Home is the host's dashboard, and there is no Categories tab: the
  // business side does not browse (see lib/audience.ts).
  const homeTarget = isProvider ? '/(provider)/dashboard' : '/(tourist)/home';
  const homeActive = activeFor(isProvider ? ['/dashboard', '/(provider)/dashboard'] : ['/(tourist)/home', '/home']);
  const tripsActive = activeFor([tripsTarget]);
  const accountActive = activeFor(['/profile', '/account', '/edit-profile']);
  // The host feed, a tab of its own like an Instagram feed. Anyone can read it, signed in or not.
  const feedActive = activeFor(['/feed']);

  const tint = (active: boolean) => (active ? ACTIVE : colors.inkSoft);

  const tap = (fn: () => void) => () => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    fn();
  };

  const Container = Platform.OS === 'web' ? View : BlurView;
  const containerProps = Platform.OS === 'web' ? {} : ({ intensity: 40, tint: 'light' } as const);

  // A floating frosted pill, as Instagram's iOS bar: it sits above the home indicator with the
  // page showing round it, and the active tab gets its own tinted pill.
  return (
    <View style={[styles.float, { marginBottom: Math.max(insets.bottom, 10) }]}>
      <Container {...(containerProps as object)} style={styles.bar}>
        <Tab
          label={isProvider ? t('navDashboard') : t('navHome')}
          active={homeActive}
          onPress={tap(() => {
            setTypeOpen(false);
            router.navigate(homeTarget as never);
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

        {isProvider ? null : (
          <Tab
            label={t('navCategories')}
            active={typeOpen}
            onPress={tap(() => setTypeOpen((v) => !v))}
            accessibilityRole="button"
            expanded={typeOpen}
            icon={<SquaresFour size={20} weight={typeOpen ? 'bold' : 'regular'} color={tint(typeOpen)} />}
          />
        )}

        <Tab
          label={t('navProfile')}
          active={accountActive}
          onPress={tap(() => go(accountTarget, accountTarget))}
          icon={<User size={20} weight={accountActive ? 'bold' : 'regular'} color={tint(accountActive)} />}
        />
      </Container>
    </View>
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
      <View style={[styles.itemPill, active && styles.itemPillOn]}>
        {icon}
        <Txt
          font={active ? 'displayBlack' : 'bodyBold'}
          size={10}
          color={active ? ACTIVE : colors.inkSoft}
          center
          numberOfLines={1}
        >
          {label}
        </Txt>
      </View>
    </Pressable>
  );
}

/** The active tab: the button teal, on a pill of the same teal at 12%. */
const ACTIVE = colors.button;

const styles = StyleSheet.create({
  // Holds the shadow; the bar inside clips the blur to the pill.
  float: {
    marginHorizontal: 12,
    borderRadius: 32,
    shadowColor: '#14201A',
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 14,
  },
  bar: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    backgroundColor: 'rgba(255,255,255,0.82)',
  },
  // Five equal columns, as the site's `grid-cols-5`.
  item: { flex: 1, height: '100%', alignItems: 'stretch', justifyContent: 'center', paddingHorizontal: 1 },
  itemPill: { alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 7, borderRadius: 26 },
  itemPillOn: { backgroundColor: 'rgba(31,102,86,0.12)' },
  pressed: { opacity: 0.6, transform: [{ scale: 0.95 }] },
});
