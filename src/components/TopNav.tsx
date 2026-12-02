import { usePathname, useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { type Ag, useAg, useAgStyles } from '@/ag';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { contentMax, radius, useLayout, touch } from '@/theme';

import { Txt } from './Txt';
import { Logo } from './Logo';
import { Wordmark } from './Wordmark';
import { Monogram, Touch } from './ui';

export type NavLink = { href: string; label: string; icon?: string };

/** Routes that are their own full-screen moment and take no site chrome. */
const BARE_ROUTES = ['/', '/login', '/interests'];

/**
 * The persistent site header. Lives at the root so it survives navigation into
 * pushed routes (a stay, checkout, a confirmation) the way a website's header
 * does — a tab-group header would vanish the moment you opened a listing.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { state } = useStore();
  const { isWide } = useLayout();

  if (!isWide) return null;
  if (BARE_ROUTES.includes(pathname)) return null;

  if (state.mode === 'provider') {
    const links: NavLink[] = [
      { href: '/dashboard', label: t('navDashboard') },
      { href: '/bookings', label: t('navBookings') },
      { href: '/listing', label: t('navListing') },
      { href: '/chats', label: t('navChats') },
      { href: '/feed', label: t('navFeed') },
      // `/account` resolves to the traveller privacy screen when both route groups are present.
      // The shared profile hub is the provider's actual account surface and keeps the mode switch.
      { href: '/profile', label: t('navProfile') },
    ];
    return <TopNav links={links} showAccount={false} />;
  }

  // The site's header carries the categories themselves, which is also what the
  // app now has screens for — Stays, Rides, Eat, Nature and Culture are gone.
  const links: NavLink[] = [
    { href: '/home', label: t('navHome') },
    { href: '/category/spot', label: t('navSpots') },
    { href: '/category/homestay', label: t('navHomestays') },
    { href: '/category/driver', label: t('navDrivers') },
    { href: '/category/cafe', label: t('navCafes') },
    { href: '/category/event', label: t('navEvents') },
    { href: '/category/biodiversity', label: t('navBiodiversity') },
    { href: '/feed', label: t('navFeed') },
  ];
  return <TopNav links={links} />;
}

/**
 * The website header. Shown instead of the bottom tab bar from the tablet
 * breakpoint up, because a thumb-reach nav pinned to the bottom of a 1440px
 * window is the one piece of phone chrome that never translates.
 */
export function TopNav({
  links,
  showAccount = true,
}: {
  links: NavLink[];
  /** Provider mode has its own account row, so it opts out of the guest cluster. */
  showAccount?: boolean;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  const { state, unreadCount } = useStore();
  const { gutter, isDesktop } = useLayout();

  return (
    <View style={styles.bar}>
      <View style={[styles.inner, { paddingHorizontal: gutter }]}>
        <Touch
          accessibilityRole="link"
          accessibilityLabel="aangan — home"
          onPress={() => router.navigate('/(tourist)/home')}
          style={styles.brand}
        >
          <Logo size={30} />
          {isDesktop ? <Wordmark height={16} /> : null}
        </Touch>

        <View style={styles.links}>
          {links.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Touch
                key={link.href}
                accessibilityRole="link"
                accessibilityState={{ selected: active }}
                accessibilityLabel={link.label}
                onPress={() => router.navigate(link.href as never)}
                style={[styles.link, active && styles.linkActive]}
              >
                <Txt
                  font={active ? 'bodyBold' : 'bodySemi'}
                  size={13.5}
                  color={active ? c.r : c.ink7}
                >
                  {link.icon ? `${link.icon} ` : ''}
                  {link.label}
                </Txt>
              </Touch>
            );
          })}
        </View>

        {showAccount ? (
          <View style={styles.actions}>
            {!state.hasPass ? (
              <Touch
                accessibilityRole="button"
                accessibilityLabel={t('passGetIt')}
                onPress={() => router.push('/pass')}
                style={styles.passBtn}
              >
                <Txt font="bodyBold" size={12.5} color={c.onR}>
                  🎟 {t('passPerYear')}
                </Txt>
              </Touch>
            ) : null}

            <Touch
              accessibilityRole="link"
              accessibilityLabel={t('navMyTrips')}
              onPress={() => router.push('/trips')}
              style={styles.link}
            >
              <Txt font="bodySemi" size={13.5} color={c.ink7}>
                🎒 {isDesktop ? t('navMyTrips') : ''}
              </Txt>
            </Touch>

            <Touch
              accessibilityRole="link"
              accessibilityLabel="Notifications"
              onPress={() => router.push('/notifications')}
              style={styles.iconBtn}
            >
              <Txt size={16}>🔔</Txt>
              {unreadCount > 0 ? (
                <View style={styles.dot}>
                  <Txt font="bodyBold" size={9} color={c.rPress}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Txt>
                </View>
              ) : null}
            </Touch>

            <Touch
              accessibilityRole="link"
              accessibilityLabel={t('navProfile')}
              onPress={() => router.push('/profile')}
            >
              <Monogram letter={state.user.monogram} size={36} corner={13} fontSize={13} />
            </Touch>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  bar: {
    backgroundColor: c.surface,
    borderBottomWidth: 1,
    borderBottomColor: c.hairline,
  },
  inner: {
    width: '100%',
    maxWidth: contentMax,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingVertical: 12,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  links: { flexDirection: 'row', alignItems: 'center', gap: 2, flex: 1, flexWrap: 'wrap' },
  link: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.chip, minHeight: touch, justifyContent: 'center' },
  linkActive: { backgroundColor: c.soft },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  passBtn: {
    backgroundColor: c.r,
    borderRadius: radius.chip,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: touch,
    justifyContent: 'center',
  },
  iconBtn: {
    width: touch,
    height: touch,
    borderRadius: touch / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 1,
    right: 0,
    minWidth: 15,
    height: 15,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: c.rTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
