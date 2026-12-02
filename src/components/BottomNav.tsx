import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { router, usePathname } from 'expo-router';
import { Compass, House, ImagesSquare, Storefront, Ticket, User } from 'phosphor-react-native';
import React from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Ag, useAg, useAgStyles } from '@/ag';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';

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
export function BottomNav() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { state } = useStore();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  const isProvider = state.mode === 'provider';
  const signedIn = state.signedIn;

  const [avatarFailed, setAvatarFailed] = React.useState(false);
  const avatar = state.signedIn && !avatarFailed ? state.user.avatar : null;
  React.useEffect(() => setAvatarFailed(false), [state.user.avatar]);

  const go = (target: string, next: string) => {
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

  const activeFor = (routes: string[]) => routes.some((r) => pathname.startsWith(r));

  // On the business side Home is the host's dashboard, and there is no Categories tab: the
  // business side does not browse (see lib/audience.ts).
  const homeTarget = isProvider ? '/(provider)/dashboard' : '/(tourist)/home';
  const homeActive = activeFor(isProvider ? ['/dashboard', '/(provider)/dashboard'] : ['/(tourist)/home', '/home']);
  const tripsActive = activeFor([tripsTarget]);
  const accountActive = activeFor(['/profile', '/account', '/edit-profile']);
  // The host feed, a tab of its own like an Instagram feed. Anyone can read it, signed in or not.
  const feedActive = activeFor(['/feed']);
  // Explore is a screen of its own (app/explore.tsx), as on the website.
  const exploreActive = activeFor(['/explore']);

  const tint = (active: boolean) => (active ? c.r : c.ink7);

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
            router.navigate('/feed' as never);
          })}
          icon={<ImagesSquare size={20} weight={feedActive ? 'bold' : 'regular'} color={tint(feedActive)} />}
        />

        {isProvider ? null : (
          <Tab
            label={t('navExplore')}
            active={exploreActive}
            onPress={tap(() => router.navigate('/explore' as never))}
            icon={<Compass size={20} weight={exploreActive ? 'bold' : 'regular'} color={tint(exploreActive)} />}
          />
        )}

        <Tab
          label={t('navProfile')}
          active={accountActive}
          onPress={tap(() => go(accountTarget, accountTarget))}
          icon={
            // The profile photo lives here, as on the website's bar.
            avatar ? (
              <Image
                source={{ uri: avatar }}
                onError={() => setAvatarFailed(true)}
                style={[styles.avatar, accountActive && styles.avatarOn]}
                accessibilityIgnoresInvertColors
              />
            ) : state.signedIn && state.user.name ? (
              <View style={[styles.initial, accountActive && styles.initialOn]}>
                <Txt font="displayBlack" size={11} color={accountActive ? c.onR : c.inkStrong}>
                  {state.user.monogram}
                </Txt>
              </View>
            ) : (
              <User size={20} weight={accountActive ? 'bold' : 'regular'} color={tint(accountActive)} />
            )
          }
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
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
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
          color={active ? c.r : c.ink7}
          center
          numberOfLines={1}
        >
          {label}
        </Txt>
      </View>
    </Pressable>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  // Holds the shadow; the bar inside clips the blur to the pill.
  float: {
    marginHorizontal: 12,
    borderRadius: 32,
    shadowColor: 'black', // a shadow, black in both modes
    // Deeper than before so the bar still stands out on white screens.
    shadowOpacity: 0.28,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 10 },
    elevation: 18,
  },
  bar: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderRadius: 32,
    overflow: 'hidden',
    // Dark enough to see on a white page or a white card behind the bar (website: border-[rgba(20,32,26,0.3)]).
    borderWidth: 1,
    borderColor: c.outline,
    backgroundColor: c.surface,
  },
  // Five equal columns, as the site's `grid-cols-5`.
  item: { flex: 1, height: '100%', alignItems: 'stretch', justifyContent: 'center', paddingHorizontal: 1 },
  itemPill: { alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 7, borderRadius: 26 },
  // The active tab: the accent, on a pill of the accent's tint.
  itemPillOn: { backgroundColor: c.rTint },
  pressed: { opacity: 0.6, transform: [{ scale: 0.95 }] },
  avatar: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)' },
  avatarOn: { borderWidth: 2, borderColor: c.r },
  initial: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: c.soft },
  initialOn: { backgroundColor: c.r },
});
