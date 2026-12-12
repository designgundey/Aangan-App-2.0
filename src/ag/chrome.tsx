/**
 * The app's chrome in the website's look (docs/REDESIGN_PLAN_2026-12-01.md, Phase 1):
 * - AgHeader: frontend/src/components/Header.tsx — wordmark and Beta, Search (not on Home), the
 *   bell with the unread count, Log in on the tab roots when signed out.
 * - AgTabBar: components/BottomNav.tsx — Home, Feed, My trip, Saved, Account; hosts get Bookings
 *   (with the waiting count) in place of My trip.
 * - PageBack: components/PageBack.tsx — the round one-step-back button.
 * - SwitchPromptHost / askToSwitch: components/TravellerOnly.tsx — "Switch to Traveller?" when a
 *   host on the business side books or saves.
 */
import { BlurView } from 'expo-blur';
import { router, usePathname } from 'expo-router';
import { Storefront } from 'phosphor-react-native/src/icons/Storefront';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Image, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { providerWaitingCount } from '@/api/endpoints';
import { Wordmark } from '@/components/Wordmark';
import { openSearchPopup } from '@/components/searchPopupBus';
import { useI18n } from '@/i18n';
import { useStore, useStoreSelect } from '@/state/store';
import { useLayout } from '@/theme';

import type { IconName } from './icons';
import { AgSheet, AgText, Button, Icon, IconButton, Seg } from './primitives';
import { Press } from './Press';
import { onSwitchAsked, type SwitchWhat } from './switchPrompt';
import { useAg, useAgTheme } from './ThemeProvider';

/**
 * The header's sun/moon. On since Phase 6 (2026-12-02), when every screen reads its colours from
 * the theme; it was hidden while the old fixed-colour screens had no dark version.
 */
export const DARK_MODE_SWITCH = true;

/* ---------- where the chrome shows ---------- */

/**
 * Screens that draw their own top: the splash, sign-in, the design gallery, and screens not yet
 * redesigned whose own top runs under the status bar: the listing
 * pages' photo heroes until Phase 3.
 */
const OWN_TOP = [/^\/$/, /^\/login/, /^\/dev\//];

/** The tab roots: Log in shows on these when signed out (the website's TAB_ROOTS). */
export const TAB_ROOTS = ['/home', '/feed', '/trips', '/saved', '/profile', '/bookings'];

/** Whether the global header is drawn over this route (on a phone). */
export function useAgHeaderShown(): boolean {
  const pathname = usePathname();
  const { isWide } = useLayout();
  return !isWide && !OWN_TOP.some((re) => re.test(pathname));
}

/* ---------- header ---------- */

export function AgHeader() {
  const { t } = useI18n();
  const ag = useAg();
  const { c } = ag;
  const { mode, setMode } = useAgTheme();
  // Only what the header shows: it is on every screen, so it no longer renders on every store change.
  const signedIn = useStoreSelect((s) => s.signedIn);
  const unreadAll = useStoreSelect((s) => s.notifications.filter((n) => n.unread).length);
  const businessSearch = useStoreSelect((s) => s.mode === 'provider' && !!s.provider);
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const onHeaderBack = useHeaderBackAction(pathname);
  if (!useAgHeaderShown()) return null;

  const unread = signedIn ? unreadAll : 0;
  const isRoot = TAB_ROOTS.includes(pathname);
  const showLogin = isRoot && !signedIn;
  // Drawn for a ~390dp phone; signed out it needed ~440dp and the wordmark slid under the icons on
  // the common 360dp Androids. Narrow screens drop the Beta tag, draw the wordmark smaller, and while
  // the Log in pill shows, the bell (a signed-out person has no notifications).
  const narrow = width < 400;

  return (
    <View style={[s.header, { paddingTop: insets.top, backgroundColor: c.page }]} testID="site-header">
      <View style={[s.headerRow, narrow && { paddingHorizontal: 12 }]}>
        {/* Back, left of the logo, on every page but the tab roots (Home, Feed, My trip, Saved, Account). */}
        {isRoot ? null : (
          <View style={{ marginRight: 8 }}>
            <IconButton small label={t('agBack')} icon="back" onPress={onHeaderBack} testID="header-back" />
          </View>
        )}
        <Press accessibilityRole="link" accessibilityLabel="aangan" onPress={() => router.navigate('/home' as never)}
          style={s.brand} testID="brand-link">
          <Wordmark height={narrow ? 22 : 26} color={c.inkStrong} />
        </Press>
        <View style={s.actions}>
          {/* Business mode searches the business's own bookings, listings and notifications (website SearchSheet). */}
          <IconButton label={t('agSearch')} icon="search" testID="header-search"
            onPress={() => (businessSearch ? router.navigate('/host-search' as never) : openSearchPopup())} />
          {DARK_MODE_SWITCH ? (
            <IconButton label={t('agDarkMode')} icon={mode === 'dark' ? 'sun' : 'moon'} on={false}
              onPress={() => setMode(mode === 'dark' ? 'light' : 'dark')} testID="header-mode" />
          ) : null}
          {narrow && showLogin ? null : (
            <IconButton label={t('agNotifications')} icon="bell" badge={unread} badgeMax={9} onPress={() => router.navigate('/notifications' as never)} testID="header-notifications" />
          )}
          {showLogin ? (
            <Press accessibilityRole="link" onPress={() => router.push(`/(onboarding)/login?next=${encodeURIComponent(pathname)}` as never)}
              style={[s.login, { backgroundColor: c.r }]} testID="header-login">
              <AgText variant="buttonSmall" color={c.onR}>{t('agLogin')}</AgText>
              <Icon name="arrowne" size={18} color={c.onR} />
            </Press>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/* ---------- tab bar ---------- */

type Tab = { key: string; label: string; icon: IconName; go: string; active: boolean; badge?: number; signIn?: boolean };

/** How often the host's waiting count is read again (the website: on page change at most every 30 s, and every 60 s). */
const WAITING_FRESH_MS = 30_000;
let lastWaiting = 0;
let lastWaitingCheck = 0;

function useWaitingCount(host: boolean, userKey: string | undefined): number {
  const pathname = usePathname();
  const [waiting, setWaiting] = useState(lastWaiting);
  const forUser = useRef(userKey);
  forUser.current = host ? userKey : undefined;
  useEffect(() => {
    if (!host || !userKey) {
      lastWaiting = 0;
      lastWaitingCheck = 0;
      setWaiting(0);
      return undefined;
    }
    const read = () => {
      lastWaitingCheck = Date.now();
      providerWaitingCount()
        .then((n) => {
          if (forUser.current !== userKey) return;
          lastWaiting = n;
          setWaiting(n);
        })
        .catch(() => {});
    };
    if (Date.now() - lastWaitingCheck > WAITING_FRESH_MS) read();
    const every = setInterval(() => AppState.currentState === 'active' && read(), 60_000);
    return () => clearInterval(every);
  }, [host, userKey, pathname]);
  return waiting;
}

export function AgTabBar() {
  const { t } = useI18n();
  const ag = useAg();
  const { c } = ag;
  // The slices the tab bar shows (it is on every screen): mode, account, photo, saved count.
  const host = useStoreSelect((s) => s.mode === 'provider');
  const signedIn = useStoreSelect((s) => s.signedIn);
  const user = useStoreSelect((s) => s.user);
  const hostAvatar = useStoreSelect((s) => s.provider?.hostAvatar ?? null);
  const savedCount = useStoreSelect((s) => s.savedIds.length);
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const waiting = useWaitingCount(host, signedIn ? user.id || user.phone : undefined);

  // The account photo, or in Business mode the business's host photo when there is none (the
  // website's BottomNav: user.avatar || (hostMode && host_avatar)).
  const photo = user.avatar || (host ? hostAvatar : null) || null;
  const [avatarFailed, setAvatarFailed] = useState(false);
  const avatar = signedIn && !avatarFailed ? photo : null;
  useEffect(() => setAvatarFailed(false), [photo]);

  const on = (...prefixes: string[]) => prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const saved = signedIn ? savedCount : 0;

  // Hosts keep the traveller's five tabs; My trip becomes Bookings. Account stays lit on the
  // business pages, which open from it (the website, 2026-11-27).
  const tabs: Tab[] = [
    { key: 'home', label: t('navHome'), icon: 't_home', go: '/home', active: on('/home') },
    { key: 'feed', label: t('navFeed'), icon: 't_feed', go: '/feed', active: on('/feed') },
    host
      ? { key: 'trips', label: t('agTabBookings'), icon: 't_trip', go: '/(provider)/bookings', active: on('/bookings'), badge: waiting, signIn: true }
      : { key: 'trips', label: t('agTabTrips'), icon: 't_trip', go: '/trips', active: on('/trips'), signIn: true },
    // Saved and Account open signed out too (they ask to sign in themselves), as on the website;
    // My trip has no signed-out view yet, so it goes to sign-in.
    { key: 'saved', label: t('agTabSaved'), icon: 't_saved', go: '/saved', active: on('/saved'), badge: saved },
    {
      key: 'account', label: t('agTabAccount'), icon: 't_me', go: '/profile',
      // A host's business pages open from Account, so it stays lit on them.
      active: on('/profile', '/account', '/edit-profile', '/traveller-dashboard') || (host && on('/dashboard', '/provider')),
    },
  ];

  const Container = Platform.OS === 'web' ? View : BlurView;
  const blur = Platform.OS === 'web' ? {} : ({ intensity: 30, tint: ag.dark ? 'dark' : 'light' } as const);

  return (
    // A floating capsule, inset from the sides and lifted above the home indicator, not an edge-to-edge strip.
    <Container {...(blur as object)} style={[s.tabbar, { marginBottom: Math.max(insets.bottom, 10), borderColor: c.hairline, backgroundColor: `${c.page}F2`, boxShadow: ag.shadow.warm }]}
      accessibilityRole="tablist" testID="bottom-nav">
      {tabs.map((tab) => {
        const fg = tab.active ? c.r : c.inkMuted;
        const isAccount = tab.key === 'account';
        const initial = isAccount && signedIn ? user.monogram : '';
        return (
          <Press
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.badge ? `${tab.label}, ${tab.badge}` : tab.label}
            accessibilityState={{ selected: tab.active }}
            onPress={() => router.navigate((tab.signIn && !signedIn ? `/(onboarding)/login?next=${encodeURIComponent(tab.go)}` : tab.go) as never)}
            style={s.tab}
            testID={`bottom-nav-${tab.key}`}
          >
            <View style={s.ind}>
              {isAccount && avatar ? (
                <Image source={{ uri: avatar }} onError={() => setAvatarFailed(true)} style={[s.av, { borderColor: fg }]} testID="bottom-nav-avatar" />
              ) : isAccount && initial ? (
                <View style={[s.av, { borderColor: fg }]} testID="bottom-nav-initial">
                  <AgText variant="badge" color={fg}>{initial}</AgText>
                </View>
              ) : (
                <Icon name={tab.icon} size={24} color={fg} />
              )}
              {tab.badge ? (
                <View style={[s.badge, { backgroundColor: c.fail }]}>
                  <AgText variant="badge" color="#FFFFFF">{tab.badge > 99 ? '99+' : tab.badge}</AgText>
                </View>
              ) : null}
            </View>
            {/* The bar is a fixed 60 high (screens pad for it), so its labels grow less than body text. */}
            <AgText variant="tag" color={fg} numberOfLines={1} maxFontSizeMultiplier={1.15}>{tab.label}</AgText>
          </Press>
        );
      })}
    </Container>
  );
}

/** The tab bar's height above the safe area (aangan.css --tabbar-h). */
export const AG_TABBAR_H = 60;

/* ---------- back ---------- */

/** The website's PageBack: a 36 round outlined button that goes one step back (Home with no history). */
/*
 * The header's back button (left of the logo) does what the page's own back would: each mounted
 * PageBack registers its action with its path, and the header uses the newest one for this path.
 */
type BackEntry = { id: number; path: string; fn?: () => void };
let backEntries: BackEntry[] = [];
let backSeq = 0;
const backListeners = new Set<() => void>();
const backChanged = () => backListeners.forEach((l) => l());

function goBackDefault() {
  if (router.canGoBack()) router.back();
  else router.replace('/home' as never);
}

/** What the header's back does on this path: the page's own back when it has one. */
function useHeaderBackAction(pathname: string): () => void {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    backListeners.add(l);
    return () => { backListeners.delete(l); };
  }, []);
  const mine = [...backEntries].reverse().find((e) => e.path === pathname);
  return () => (mine?.fn ? mine.fn() : goBackDefault());
}

export function PageBack({ onBack, testID = 'page-back' }: { onBack?: () => void; testID?: string }) {
  const { t } = useI18n();
  const { c } = useAg();
  const headerShown = useAgHeaderShown();
  const pathname = usePathname();
  const fn = useRef(onBack);
  fn.current = onBack;
  // With the header on screen, its back button does this page's back; the page's own circle hides.
  useEffect(() => {
    if (!headerShown) return;
    const id = ++backSeq;
    backEntries = [...backEntries, { id, path: pathname, fn: () => (fn.current ? fn.current() : goBackDefault()) }];
    backChanged();
    return () => { backEntries = backEntries.filter((e) => e.id !== id); backChanged(); };
  }, [headerShown, pathname]);
  if (headerShown) return null;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={t('agBack')}
      onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/home' as never)))}
      hitSlop={4}
      style={[s.back, { borderColor: c.outline, backgroundColor: c.surface }]}
      testID={testID}
    >
      <Icon name="back" size={16} color={c.inkStrong} />
    </Press>
  );
}

/* ---------- switch to traveller ---------- */

export type ViewAs = 'owner' | 'traveller';

/**
 * Over a host's own listing on the business side (the website's ListingDetail own-listing-preview):
 * "View as" Your view / Guest view. Guest view shows the page as a traveller sees it, Book included,
 * but Book only says it is a preview.
 */
export function OwnListingPreview({ viewAs, onChange }: { viewAs: ViewAs; onChange: (v: ViewAs) => void }) {
  const { t } = useI18n();
  const { c } = useAg();
  return (
    <View style={[s.browse, { backgroundColor: c.blush, borderColor: c.blush2, flexDirection: 'column', alignItems: 'flex-start' }]} testID="own-listing-preview">
      <Seg<ViewAs> value={viewAs} onChange={onChange} label={t('bgViewAs')} style={{ alignSelf: 'flex-start', minWidth: 264, maxWidth: '100%' }}
        options={[
          { value: 'owner', label: t('bgViewOwner'), testID: 'view-as-owner' },
          { value: 'traveller', label: t('bgViewGuest'), testID: 'view-as-traveller' },
        ]} />
      <AgText variant="small" color={c.inkStrong}>{viewAs === 'owner' ? t('businessGatePreview') : t('bgPreviewGuest')}</AgText>
    </View>
  );
}

/**
 * Over a place opened on the business side (the website's BusinessBrowseNote): look around freely;
 * booking and saving wait for Traveller. Shown at the top of the page, as on the website; Book stays
 * and asks to switch (askToSwitch).
 */
export function BusinessBrowseNote() {
  const { t } = useI18n();
  const ag = useAg();
  const { c } = ag;
  const { setMode } = useStore();
  return (
    <View style={[s.browse, { backgroundColor: c.blush, borderColor: c.blush2 }]} testID="business-browse-note">
      <AgText variant="small" color={c.inkStrong} style={{ flex: 1, minWidth: 160 }}>{t('agBrowseNote')}</AgText>
      <Button size="sm" go label={t('businessGateSwitch')} onPress={() => setMode('tourist')} testID="business-browse-switch" />
    </View>
  );
}


/** The "You're in Business mode" sheet, mounted once in app/_layout.tsx. */
export function SwitchPromptHost() {
  const { t } = useI18n();
  const { c } = useAg();
  const { state, setMode } = useStore();
  const [what, setWhat] = useState<SwitchWhat | null>(null);
  useEffect(() => {
    return onSwitchAsked((w) => setWhat(w));
  }, []);
  // Switched some other way while it was open: nothing left to ask.
  useEffect(() => {
    if (state.mode !== 'provider') setWhat(null);
  }, [state.mode]);

  return (
    <AgSheet visible={!!what} onClose={() => setWhat(null)} testID="switch-prompt">
      <View style={{ gap: 16 }}>
        <View style={[s.bigIcon, { backgroundColor: c.rTint }]}>
          <Storefront size={28} color={c.r} />
        </View>
        <AgText variant="section" accessibilityRole="header">{t('agSwitchTitle')}</AgText>
        <AgText variant="body" color={c.inkStrong} testID="switch-prompt-body">{t(what === 'save' ? 'agSwitchSave' : 'agSwitchBook')}</AgText>
        <Button variant="primary" go block label={t('agSwitchOk')} testID="switch-prompt-ok"
          onPress={() => {
            setMode('tourist');
            setWhat(null);
          }} />
        <Button variant="text" label={t('agNotNow')} style={{ alignSelf: 'center' }} onPress={() => setWhat(null)} testID="switch-prompt-later" />
      </View>
    </AgSheet>
  );
}


const s = StyleSheet.create({
  header: { zIndex: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64, paddingHorizontal: 16, paddingVertical: 8 },
  brand: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, height: 44 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  login: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 16, paddingRight: 12, borderRadius: 999 },
  tabbar: { flexDirection: 'row', marginHorizontal: 12, paddingHorizontal: 6, borderWidth: 1, borderRadius: 999, overflow: 'hidden' },
  tab: { flex: 1, height: AG_TABBAR_H, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 6, paddingHorizontal: 2 },
  ind: { width: 48, height: 28, alignItems: 'center', justifyContent: 'center' },
  av: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badge: { position: 'absolute', top: -2, right: 4, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  back: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  browse: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 22, borderWidth: 1 },
  bigIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
