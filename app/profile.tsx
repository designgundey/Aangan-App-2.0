import { useRouter } from 'expo-router';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarBlank,
  Camera,
  CaretRight,
  ChartLineUp,
  Compass,
  FileText,
  Gift,
  Heart,
  IdentificationCard,
  Lock,
  Newspaper,
  PencilSimple,
  Plus,
  Scroll,
  SealCheck,
  ShieldCheck,
  SignOut,
  SlidersHorizontal,
  Storefront,
  Ticket,
  type IconProps,
} from 'phosphor-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { accentOf, AgText, Box, Button, Icon, IconButton, MenuIcon, MenuRow, PageHead, PALETTES, useAg, useAgTheme } from '@/ag';
import { Wordmark } from '@/components/Wordmark';
import { mix as mixColour } from '@/lib/businessTheme';
import { TravellerPanels } from '@/components/TravellerPanels';
import { Avatar, Body, Card, PassCard as MemberCard, PriceBreakup, ProgressBar, Screen, Touch, Txt } from '@/components';
import { rupees, useHostPlanPrice } from '@/lib/prices';
import { useI18n } from '@/i18n';
import { formatPassExpiry } from '@/api/support';
import { hasRealName, maskPhone, profileCompletion } from '@/lib/profile';
import { hostGate } from '@/lib/hostGate';
import { renewalState } from '@/lib/hostPlan';
import { graceLeft } from '@/lib/hostQuickFill';
import { useHostSignupInfo } from '@/provider/form/QuickFill';
import { useProfilePhoto } from '@/media/useProfilePhoto';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';
import { button as buttonSize, colors, radius, touch } from '@/theme';

/**
 * 14 · PROFILE.
 *
 * One account hub for both sides of the app. A traveller sees their pass, saved places and
 * settings; someone who has registered a business also gets a Traveller / Host switch, and the
 * Host side gathers their listings, bookings and plan. The switch is the app's `mode`, so it also
 * flips the bottom bar's second slot between My trips and My listings.
 *
 * Only rows with a working destination are shown. The design concept also has saved travellers,
 * invoices, an emergency contact, WhatsApp support, earnings and reviews; none of those exist yet,
 * and a row that opens nothing is worse than no row.
 */
export default function ProfileScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { state, signOut, usingApi } = useStore();
  const photo = useProfilePhoto();
  const [signingOut, setSigningOut] = useState(false);

  // On the no-server demo there is no account to sign into, so the demo persona stands in.
  const identified = !usingApi || state.signedIn;
  const isHost = !!state.provider && state.mode === 'provider';

  const onSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.replace('/(tourist)/home');
    } finally {
      setSigningOut(false);
    }
  };

  // The Account tab, as the website's (TouristDashboard): who you are, the menu, then the rest.
  return (
    <Screen>
      <Body padded={false} bottomPad={28} contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 16, gap: 16 }}>
        <PageHead eyebrow={t('agYourAccount')} title={t('agTabAccount')} />

        {identified ? (
          <IdentityCard onPhoto={photo.edit} photoBusy={photo.busy} />
        ) : (
          <SignedOutCard onSignIn={() => router.push('/(onboarding)/login?next=%2Fprofile')} />
        )}

        <AccountMenu identified={identified} isHost={isHost} />

        {identified && !isHost ? <CompletionCard onPhoto={photo.choose} /> : null}

        {isHost ? <HostSide /> : <TravellerSide identified={identified} />}

        <BusinessCard isHost={isHost} />

        <AccountFoot />

        {usingApi && state.signedIn ? (
          <Button icon={<SignOut size={18} color={colors.ink} />} label={t('signOut')} onPress={() => void onSignOut()}
            disabled={signingOut} style={{ alignSelf: 'center' }} testID="profile-sign-out" />
        ) : null}
      </Body>
    </Screen>
  );
}

/**
 * The website's menu card: a host's business pages first (in Business mode), then Profile, Theme
 * colour (with its swatches) and Membership. Language is left out: the app is English only.
 */
function AccountMenu({ identified, isHost }: { identified: boolean; isHost: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  const { c } = useAg();
  const { theme } = useAgTheme();
  const { state } = useStore();
  const pal = PALETTES.find((p) => p.key === theme);
  const accent = accentOf(theme);
  const go = (to: string) => () => router.push(to as never);
  const arrow = <Icon name="arrowne" size={18} color={c.inkFaint} />;
  const passOn = !!state.user.supportExpiresAt && new Date(state.user.supportExpiresAt) > new Date();
  const rows = [
    ...(isHost
      ? [
          { key: 'bdash', icon: 't_dash' as const, title: t('agBusinessDashboard'), sub: undefined, onPress: go('/(provider)/dashboard') },
          { key: 'bprof', icon: 'bag' as const, title: t('hpOpen'), sub: state.provider?.businessName || undefined, onPress: go('/provider/profile') },
          { key: 'blist', icon: 'home' as const, title: t('tileListings'), sub: undefined, onPress: go('/provider/listings') },
        ]
      : []),
    {
      key: 'profile', icon: 'person' as const, title: t('editProfile'), sub: identified ? maskPhone(state.user.phone) : undefined,
      onPress: go(identified ? '/edit-profile' : '/(onboarding)/login?next=%2Fedit-profile'),
    },
  ];
  return (
    <Box style={{ gap: 0, paddingVertical: 4 }} testID="account-menu">
      {rows.map((r) => <MenuRow key={r.key} icon={r.icon} title={r.title} sub={r.sub} right={arrow} onPress={r.onPress} testID={`account-${r.key}`} />)}
      <MenuRow icon="sun" title={t('agThemeTitle')} sub={pal ? `${pal.name} · ${pal.en}` : accent} onPress={go('/theme')} testID="account-theme"
        right={(
          <View style={{ flexDirection: 'row', paddingLeft: 4, marginRight: 4 }}>
            {[accent, mixColour(accent, '#0B0A08', 0.68), mixColour(accent, '#FFFFFF', 0.86)].map((col, i) => (
              <View key={i} style={{ width: 14, height: 14, marginLeft: i ? -4 : 0, borderRadius: 7, borderWidth: 2, borderColor: c.creme, backgroundColor: col }} />
            ))}
          </View>
        )} />
      <MenuRow icon="badge" title={isHost ? t('agBusinessMembership') : t('agMembership')}
        sub={isHost ? undefined : passOn ? t('agPassActive') : t('agGetPass')} right={arrow} last
        onPress={go(isHost ? '/(provider)/dashboard' : '/pass')} testID="account-pass" />
    </Box>
  );
}

/** "For businesses" / "Going somewhere?": the way across between the two sides (the website's biz card). */
function BusinessCard({ isHost }: { isHost: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  const { state, setMode } = useStore();
  const provider = state.provider;
  return (
    <View style={{ gap: 8 }}>
      <AgText variant="eyebrow">{isHost ? t('agGoingSomewhere') : t('agForBusinesses')}</AgText>
      <Box tone="blush" testID="account-business-card">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <MenuIcon icon={isHost ? 't_trip' : 'bag'} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <AgText variant="lead" numberOfLines={1}>
              {isHost ? t('profileTraveller') : provider ? provider.businessName || t('profileHost') : t('agBizStart')}
            </AgText>
            <AgText variant="small">
              {isHost ? t('agTravelBoxSub') : provider ? t('agBusinessDashboard') : t('agBizBoxSub')}
            </AgText>
          </View>
        </View>
        {isHost ? (
          <Button go label={t('agSwitchTraveller')} onPress={() => setMode('tourist')} testID="account-switch-traveller" />
        ) : provider ? (
          <Button go label={t('agCheckBusiness')} onPress={() => { setMode('provider'); router.push('/(provider)/dashboard' as never); }} testID="account-switch-business" />
        ) : (
          <Button go label={t('agJoinCta')} onPress={() => router.push('/provider/join')} testID="account-switch-business" />
        )}
      </Box>
    </View>
  );
}

/** The help card that closes the Account tab (the website's AccountFoot). */
function AccountFoot() {
  const router = useRouter();
  const { t } = useI18n();
  const { c } = useAg();
  const arrow = <Icon name="arrowne" size={16} color={c.inkFaint} />;
  return (
    <Box testID="account-foot">
      <View style={{ gap: 2 }}>
        <Wordmark height={18} color={c.inkStrong} />
        <AgText variant="small">{t('agByStudio')}</AgText>
      </View>
      <View>
        <MenuRow title={t('agAboutAangan')} right={arrow} onPress={() => router.push('/legal')} />
        <MenuRow title={t('agPolicies')} right={arrow} onPress={() => router.push('/legal')} last />
      </View>
      <AgText variant="small">
        {t('agHelp1')} <AgText variant="small" color={c.inkStrong} style={{ fontFamily: 'NotoSans_600SemiBold' }}>+91 90932 77919</AgText>
        {'\n'}{t('agCallHours')}
      </AgText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button size="sm" icon="phone" label={t('agCall')} onPress={() => void Linking.openURL('tel:+919093277919')} />
        <IconButton label="Instagram" icon="insta" onPress={() => void Linking.openURL('https://www.instagram.com/aanganerp')} />
        <IconButton label="Facebook" icon="fb" onPress={() => void Linking.openURL('https://www.facebook.com/profile.php?id=61594349938326')} />
      </View>
    </Box>
  );
}

/* ── Traveller ───────────────────────────────────────────────────────────── */

function TravellerSide({ identified }: { identified: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  const { state } = useStore();
  // Hosts start free, so the invitation leads with that (as on the website's banner).
  const signupInfo = useHostSignupInfo();

  const trips = state.bookings.filter((b) => b.status === 'confirmed' || b.status === 'ticket').length;
  const provider = state.provider;

  return (
    <>
      <PassCard />

      {/* Board: Aangan Points, Aangan Awards, total travel and feedback for aangan. */}
      <TravellerPanels />

      {/* A registered host already has the Traveller / Host switch at the top of the screen, so
          this card is only the invitation to list, for everyone else. */}
      {provider ? null : (
        <Touch
          accessibilityRole="button"
          onPress={() => router.push('/provider/join')}
          style={styles.hostPromo}
        >
          <View style={{ flex: 1 }}>
            <View style={styles.inline}>
              <Txt font="displayBold" size={15} color={colors.ink}>
                {t('hostPromoTitle')}
              </Txt>
              <Pill label={t('freeChip', { count: signupInfo.grace_bookings })} tone="gold" />
            </View>
            <Txt size={12.5} lineHeight={18} color={colors.textBody} style={{ marginTop: 4 }}>
              {t('hostPromoBody')}
            </Txt>
          </View>
          <View style={styles.roundGo}>
            <ArrowRight size={18} color={colors.cream} weight="bold" />
          </View>
        </Touch>
      )}

      <SectionTitle>{t('sectionYourAangan')}</SectionTitle>
      <RowGroup
        rows={[
          {
            Icon: Heart,
            title: t('rowSaved'),
            sub: t('rowSavedSub'),
            value: identified ? String(state.savedIds.length) : undefined,
            go: '/saved',
          },
          {
            Icon: Ticket,
            title: t('rowTrips'),
            sub: t('rowTripsSub'),
            value: identified ? String(trips) : undefined,
            go: '/trips',
          },
          { Icon: Newspaper, title: t('rowFeed'), sub: t('rowFeedSub'), go: '/feed' },
          {
            Icon: Gift,
            title: t('rowRefer'),
            sub: t('rowReferSub'),
            value: identified ? `${state.referrals} ${t('joined')}` : undefined,
            go: '/refer',
          },
        ]}
      />

      <SectionTitle>{t('sectionSettings')}</SectionTitle>
      <RowGroup
        rows={[
          {
            Icon: Compass,
            title: t('interestsTitle'),
            sub: t('interestsSubtitle'),
            go: '/(onboarding)/interests?edit=1',
          },
          { Icon: Bell, title: t('rowNotifications'), sub: t('rowNotificationsSub'), go: '/notifications' },
          { Icon: FileText, title: t('rowLegal'), sub: t('rowLegalSub'), go: '/legal' },
          ...(state.signedIn
            ? [{ Icon: Lock, title: t('rowAccount'), sub: t('rowAccountSub'), go: '/account' }]
            : []),
        ]}
      />
    </>
  );
}

function PassCard() {
  const router = useRouter();
  const { t } = useI18n();
  const { state } = useStore();
  const { c } = useAg();

  // Three states. Paid (or exempt, as a registered host or an admin): for life. Free time from a
  // referral: active until a date, and the ₹1 is still worth buying. Neither: not active.
  const exempt =
    state.user.role === 'admin' || (state.user.role === 'provider' && state.user.providerPaid);
  const forLife = state.passLifetime || exempt;
  const limited = state.hasPass && !forLife;
  const active = forLife || limited;

  const title = forLife
    ? t('passLifetimeTitle')
    : limited
      ? t('passLimitedTitle', { date: state.passUntil })
      : t('passInactiveTitle');
  const body = forLife ? t('passActiveBody') : limited ? t('passLimitedBody', { date: state.passUntil }) : t('passInactiveBody');

  return (
    <View style={[styles.darkCard, { backgroundColor: c.rPress }]}>
      <MemberCard
        status={forLife ? 'lifetime' : limited ? 'limited' : 'inactive'}
        name={state.user.name}
        memberId={state.user.id}
        until={state.passUntil}
      />
      <Txt font="displayBlack" size={17} color={colors.cream} style={{ marginTop: 16, letterSpacing: -0.3 }}>
        {title}
      </Txt>
      <Txt size={12.5} lineHeight={18} color={colors.textOnDarkMuted} style={{ marginTop: 4 }}>
        {body}
      </Txt>
      <View style={[styles.inlineBetween, { marginTop: 16 }]}>
        <Touch accessibilityRole="button" onPress={() => router.push('/pass')} style={styles.goldBtn}>
          <Txt font="bodyBold" size={buttonSize.main.font} color={c.r}>
            {active ? t('passCtaView') : t('passCtaGet')}
          </Txt>
        </Touch>
        {active ? null : (
          <View style={{ alignItems: 'flex-end' }}>
            <Txt font="displayBlack" size={18} color={colors.cream}>
              {t('passPrice')}
            </Txt>
            <Txt size={11} color={colors.textOnDarkFaint}>
              {t('passPriceUnit')}
            </Txt>
          </View>
        )}
      </View>
    </View>
  );
}

/* ── Host ────────────────────────────────────────────────────────────────── */

function HostSide() {
  const router = useRouter();
  const { t } = useI18n();
  const { state, renewProvider, completeProviderRegistration, startFreeRegistration, usingApi } = useStore();
  const provider = state.provider!;
  const [renewing, setRenewing] = useState(false);
  const [renewError, setRenewError] = useState<string | null>(null);
  // ₹499 a year for homestays, drivers and guides, ₹99 for cafes; renewal costs the same.
  const firstYearPrice = useHostPlanPrice(provider.role);
  const renewalPrice = firstYearPrice;

  const renew = async () => {
    setRenewError(null);
    setRenewing(true);
    try {
      await renewProvider();
    } catch (err) {
      // Dismissing the checkout sheet is a decision, not a fault — say nothing.
      if (!(err instanceof PaymentCancelled)) setRenewError((err as Error).message);
    } finally {
      setRenewing(false);
    }
  };

  // Finishing registration follows the same steps as Add a listing: a draft that never reached
  // the server goes back to setup (its listing details and pin are collected there), and a host
  // the server already has pays the first year here. The plan screen would re-submit the draft with
  // blanks for both.
  const finishRegistration = async () => {
    if (hostGate(provider, { apiEnabled: usingApi }) === 'setup') {
      router.push('/provider/setup');
      return;
    }
    setRenewError(null);
    setRenewing(true);
    try {
      await completeProviderRegistration();
    } catch (err) {
      if (!(err instanceof PaymentCancelled)) setRenewError((err as Error).message);
    } finally {
      setRenewing(false);
    }
  };

  // An unpaid sign-up starts free from here; a draft that never reached the server goes to setup.
  const startFree = async () => {
    if (hostGate(provider, { apiEnabled: usingApi }) === 'setup') {
      router.push('/provider/setup');
      return;
    }
    setRenewError(null);
    setRenewing(true);
    try {
      await startFreeRegistration();
    } catch (err) {
      setRenewError((err as Error).message);
    } finally {
      setRenewing(false);
    }
  };

  const suspended = provider.status === 'suspended';
  const registered = provider.planActive && !suspended;
  // A registered host whose year has ended: the server hides their listings until they renew.
  const renewal = renewalState(provider);
  const lapsed = registered && renewal === 'lapsed';
  // The last 30 days of a live year: renewal is open and adds a year on top of what is left.
  const renewable = registered && renewal === 'open';
  // Paid up but not yet verified by an admin: the server keeps the listings private.
  const awaitingApproval = registered && !lapsed && provider.approvalPending === true;
  const live = registered && !lapsed && !awaitingApproval;
  const until = provider.planExpiresAt ? formatPassExpiry(provider.planExpiresAt) : null;
  // The free start (server lib/hostGrace.ts): live without paying until the first bookings.
  const grace = registered ? provider.grace ?? null : null;
  const graceShown = !!grace && !awaitingApproval;

  const tiles: { Icon: React.ComponentType<IconProps>; title: string; sub: string; go: string }[] = [
    // The business profile (app/provider/profile.tsx): details, photos, prices, availability.
    { Icon: IdentificationCard, title: t('hpOpen'), sub: t('hpOpenSub'), go: '/provider/profile' },
    // How the public page reads (app/provider/website.tsx): headline, notice, section order.
    { Icon: SlidersHorizontal, title: t('siteTitle'), sub: t('siteTileSub'), go: '/provider/website' },
    { Icon: Storefront, title: t('tileListings'), sub: t('tileListingsSub'), go: '/provider/listings' },
    { Icon: CalendarBlank, title: t('tileBookings'), sub: t('tileBookingsSub'), go: '/(provider)/bookings' },
    { Icon: ChartLineUp, title: t('tileDashboard'), sub: t('tileDashboardSub'), go: '/(provider)/dashboard' },
    { Icon: ShieldCheck, title: t('tileVerification'), sub: t('tileVerificationSub'), go: '/provider/kyc' },
    { Icon: Newspaper, title: t('tileFeed'), sub: t('tileFeedSub'), go: '/feed' },
  ];


  const badge = graceShown
    ? t('graceLabel')
    : live
    ? t('passBadgeActive')
    : awaitingApproval
      ? t('approvalPendingBadge')
      : lapsed
      ? t('hostPlanBadgeLapsed')
      : suspended
        ? t('hostPlanBadgeSuspended')
        : t('hostPlanBadgePending');
  const title = graceShown
    ? grace!.paused
      ? t('gracePausedTitle')
      : t('graceTitle', { used: grace!.used, limit: grace!.limit })
    : !registered && !suspended
    ? t('startFreeTitle')
    : live
    ? until
      ? t('hostPlanLiveTitle', { date: until })
      : t('hostPlanActiveTitle')
    : awaitingApproval
      ? t('approvalPendingTitle')
      : lapsed
        ? t('hostPlanLapsedTitle')
        : t('hostPlanPendingTitle');
  const body = graceShown
    ? grace!.paused
      ? t('gracePausedBody', { total: rupees(firstYearPrice.total) })
      : t('graceBody', { count: graceLeft(grace), total: rupees(firstYearPrice.total) })
    : !registered && !suspended
    ? t('startFreeBody', { total: rupees(firstYearPrice.total) })
    : live
    ? renewable
      ? t('hostPlanRenewBody', { price: rupees(firstYearPrice.base) })
      : t('hostPlanActiveBody')
    : awaitingApproval
      ? t('approvalPendingBody')
      : lapsed
        ? t('hostPlanLapsedBody', { price: rupees(firstYearPrice.base) })
        : t('hostPlanPendingBody', { price: rupees(firstYearPrice.base) });

  return (
    <>
      <View style={styles.darkCard}>
        <MemberCard
          status={live ? 'limited' : 'inactive'}
          name={provider.businessName}
          memberId={provider.id}
          until={until ?? (grace ? t('graceUsedShort', { used: grace.used, limit: grace.limit }) : t('passBadgeActive'))}
          kindLabel={t('hostCardKind')}
          holderLabel={t('hostCardHolder')}
          validityLabel={badge}
          badgeLabel={badge}
        />
        <Txt font="displayBlack" size={17} color={colors.cream} style={{ marginTop: 16, letterSpacing: -0.3 }}>
          {title}
        </Txt>
        <Txt size={12.5} lineHeight={18} color={colors.textOnDarkMuted} style={{ marginTop: 4 }}>
          {body}
        </Txt>
        {grace && provider.coOwner ? (
          <Txt size={12.5} color={colors.textOnDarkMuted} style={{ marginTop: 12 }} testID="host-plan-owner-pays">
            {t('ownersPlanMain')}
          </Txt>
        ) : grace ? (
          // On the free start: paying the first year ends it (and lifts a pause) whenever they like.
          <>
          <PriceBreakup breakup={firstYearPrice} label={t('priceHostFirstYear')} tone="dark" style={{ marginTop: 14 }} />
          <Touch
            accessibilityRole="button"
            disabled={renewing}
            onPress={() => void finishRegistration()}
            style={[styles.goldBtn, { marginTop: 16, alignSelf: 'flex-start' }]}
            testID="host-plan-grace-pay"
          >
            {renewing ? (
              <ActivityIndicator color={colors.cream} />
            ) : (
              <Txt font="bodyBold" size={13.5} color={colors.cream}>
                {t('gracePayCta', { total: rupees(firstYearPrice.total) })}
              </Txt>
            )}
          </Touch>
          </>
        ) : provider.coOwner && (lapsed || renewable) ? (
          <Txt size={12.5} color={colors.textOnDarkMuted} style={{ marginTop: 12 }} testID="host-plan-owner-pays">
            {t('ownersPlanMain')}
          </Txt>
        ) : lapsed || renewable ? (
          <>
          <PriceBreakup breakup={renewalPrice} label={t('priceHostRenewal')} tone="dark" style={{ marginTop: 14 }} />
          <Touch
            accessibilityRole="button"
            disabled={renewing}
            onPress={() => void renew()}
            style={[styles.goldBtn, { marginTop: 16, alignSelf: 'flex-start' }]}
          >
            {renewing ? (
              <ActivityIndicator color={colors.cream} />
            ) : (
              <Txt font="bodyBold" size={13.5} color={colors.cream}>
                {t('renewPlan', { total: rupees(renewalPrice.total) })}
              </Txt>
            )}
          </Touch>
          </>
        ) : suspended || registered ? null : (
          // Only a host who has not paid yet has anything to do on the plan screen. For a
          // registered one it ends in a 409 from /providers/onboard, because they already are.
          <>
          <Touch
            accessibilityRole="button"
            onPress={() => void startFree()}
            disabled={renewing}
            style={[styles.goldBtn, { marginTop: 16, alignSelf: 'flex-start' }]}
            testID="host-plan-start-free"
          >
            {renewing ? (
              <ActivityIndicator size="small" color={colors.cream} />
            ) : (
              <Txt font="bodyBold" size={13.5} color={colors.cream}>
                {t('freeCta')}
              </Txt>
            )}
          </Touch>
          <PriceBreakup breakup={firstYearPrice} label={t('priceHostFirstYear')} tone="dark" style={{ marginTop: 14 }} />
          <Touch
            accessibilityRole="button"
            onPress={() => void finishRegistration()}
            disabled={renewing}
            style={[styles.goldBtn, { marginTop: 16, alignSelf: 'flex-start' }]}
          >
            {renewing ? (
              <ActivityIndicator size="small" color={colors.cream} />
            ) : (
              <Txt font="bodyBold" size={13.5} color={colors.cream}>
                {t('freePayNow', { total: rupees(firstYearPrice.total) })}
              </Txt>
            )}
          </Touch>
          </>
        )}
        {renewError ? (
          <Txt size={12} color={colors.orange} style={{ marginTop: 10 }}>
            {renewError}
          </Txt>
        ) : null}
      </View>

      <View style={styles.grid}>
        {tiles.map(({ Icon, title, sub, go }) => (
          <Touch
            key={go}
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={() => router.push(go as never)}
            style={styles.tile}
          >
            <View style={styles.tileHeader}>
              <IconBox Icon={Icon} />
              <ArrowUpRight size={17} color={colors.textMuted} />
            </View>
            <Txt font="bodyBold" size={14} style={{ marginTop: 12 }}>
              {title}
            </Txt>
            <Txt size={11.5} lineHeight={16} color={colors.textMuted} style={{ marginTop: 2 }}>
              {sub}
            </Txt>
          </Touch>
        ))}
      </View>

      <SectionTitle>{t('sectionHostAccount')}</SectionTitle>
      <RowGroup
        rows={[
          { Icon: PencilSimple, title: t('editBusiness'), sub: t('tileListingsSub'), go: '/provider/edit' },
          { Icon: Scroll, title: t('rowHostPolicies'), sub: t('rowHostPoliciesSub'), go: '/legal' },
          { Icon: Gift, title: t('rowRefer'), sub: t('rowReferHostSub'), go: '/refer' },
          ...(state.signedIn
            ? [{ Icon: Lock, title: t('rowAccount'), sub: t('rowAccountSub'), go: '/account' }]
            : []),
        ]}
      />
    </>
  );
}

/* ── Identity ────────────────────────────────────────────────────────────── */

function IdentityCard({ onPhoto, photoBusy }: { onPhoto: () => void; photoBusy: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  const { state, setMode } = useStore();
  const user = state.user;
  const named = hasRealName(user.name);

  return (
    <Card style={styles.identity}>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={user.avatar ? t('profilePhotoChange') : t('profilePhotoAdd')}
        onPress={onPhoto}
        disabled={photoBusy}
        style={styles.avatarWrap}
      >
        <Avatar uri={user.avatar} letter={named ? user.monogram : undefined} size={60} />
        {photoBusy ? (
          <View style={styles.avatarBusy}>
            <ActivityIndicator color={colors.cream} />
          </View>
        ) : null}
        <View style={styles.cameraBadge}>
          <Camera size={12} color={colors.ink} weight="bold" />
        </View>
      </Touch>

      <View style={{ flex: 1 }}>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={t('editProfile')}
          onPress={() => router.push('/edit-profile')}
        >
          <View style={styles.inline}>
            <Txt
              font="displayBlack"
              size={18}
              numberOfLines={1}
              color={named ? colors.ink : colors.textBody}
              style={{ flexShrink: 1, letterSpacing: -0.2 }}
            >
              {named ? user.name : t('addYourName')}
            </Txt>
            <PencilSimple size={15} color={colors.textMuted} />
          </View>
          <Txt font="bodyBold" size={11.5} color={colors.green} style={{ marginTop: 5 }}>
            {t('editProfile')} ›
          </Txt>
          <Txt size={12} color={colors.textMuted} style={{ marginTop: 3 }}>
            {[maskPhone(user.phone), state.signedIn ? t('phoneVerified') : null]
              .filter(Boolean)
              .join(' · ')}
          </Txt>
        </Touch>
      </View>
    </Card>
  );
}

function SignedOutCard({ onSignIn }: { onSignIn: () => void }) {
  const { t } = useI18n();
  return (
    <Card style={styles.identity}>
      <Avatar size={60} />
      <View style={{ flex: 1 }}>
        <Txt font="displayBlack" size={18} style={{ letterSpacing: -0.2 }}>
          {t('notSignedIn')}
        </Txt>
        <Txt size={12} lineHeight={17} color={colors.textMuted} style={{ marginTop: 3 }}>
          {t('signInPrompt')}
        </Txt>
      </View>
      <Touch accessibilityRole="button" onPress={onSignIn} style={styles.signInBtn}>
        <Txt font="bodyBold" size={buttonSize.small.font} color={colors.cream}>
          {t('signIn')}
        </Txt>
      </Touch>
    </Card>
  );
}

/** Hidden once everything is filled in: a finished checklist is just noise. */
function CompletionCard({ onPhoto }: { onPhoto: () => void }) {
  const router = useRouter();
  const { t } = useI18n();
  const { state } = useStore();
  const { done, total, missing } = profileCompletion(state.user);
  if (missing.length === 0) return null;

  const chips = {
    name: { label: t('chipName'), onPress: () => router.push('/edit-profile') },
    photo: { label: t('chipPhoto'), onPress: onPhoto },
    details: { label: t('chipDetails'), onPress: () => router.push('/edit-profile') },
    email: { label: t('chipEmail'), onPress: () => router.push('/edit-profile') },
  };

  return (
    <Card style={styles.completion}>
      <View style={styles.inlineBetween}>
        <Txt font="bodyBold" size={13.5}>
          {t('finishProfile')}
        </Txt>
        <Txt size={12} color={colors.textMuted}>
          {t('finishProfileProgress', { done, total })}
        </Txt>
      </View>
      <View style={{ marginTop: 10 }}>
        <ProgressBar value={done / total} height={5} />
      </View>
      <View style={styles.chips}>
        {missing.map((key) => (
          <Touch
            key={key}
            accessibilityRole="button"
            onPress={chips[key].onPress}
            style={styles.chip}
          >
            <Plus size={12} color={colors.green} weight="bold" />
            <Txt font="bodySemi" size={12.5} color={colors.ink}>
              {chips[key].label}
            </Txt>
          </Touch>
        ))}
      </View>
    </Card>
  );
}

/* ── Pieces ──────────────────────────────────────────────────────────────── */

type RowSpec = {
  Icon: React.ComponentType<IconProps>;
  title: string;
  sub: string;
  value?: string;
  go: string;
};

function RowGroup({ rows }: { rows: RowSpec[] }) {
  const router = useRouter();
  const { c } = useAg();
  return (
    <Box style={{ gap: 0, paddingVertical: 4 }}>
      {rows.map(({ Icon: RowIcon, title, sub, value, go }, i) => (
        <MenuRow
          key={title}
          icon={<RowIcon size={20} color={c.r} />}
          title={title}
          sub={sub}
          last={i === rows.length - 1}
          onPress={() => router.push(go as never)}
          right={value ? <AgText variant="small">{value}</AgText> : <Icon name="arrowne" size={18} color={c.inkFaint} />}
        />
      ))}
    </Box>
  );
}

function IconBox({ Icon: BoxIcon }: { Icon: React.ComponentType<IconProps> }) {
  const { c } = useAg();
  return (
    <View style={[styles.iconBox, { backgroundColor: c.rTint }]}>
      <BoxIcon size={17} color={c.r} />
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <AgText variant="eyebrow" style={{ marginTop: 8 }}>{children}</AgText>;
}

function Pill({
  label,
  tone,
  icon,
}: {
  label: string;
  tone: 'gold' | 'green' | 'dim';
  icon?: React.ReactNode;
}) {
  const bg = tone === 'gold' ? colors.gold : tone === 'green' ? colors.pineLight : colors.onDarkFillStrong;
  const fg = tone === 'dim' ? colors.textOnDarkMuted : tone === 'gold' ? colors.ink : colors.cream;
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      {icon}
      <Txt font="bodyBold" size={10.5} color={fg}>
        {label}
      </Txt>
    </View>
  );
}

function ModeSwitch({
  value,
  onChange,
  labels,
}: {
  value: 'tourist' | 'provider';
  onChange: (mode: 'tourist' | 'provider') => void;
  labels: [string, string];
}) {
  const options = [
    { mode: 'tourist' as const, label: labels[0] },
    { mode: 'provider' as const, label: labels[1] },
  ];
  return (
    <View style={styles.switch} accessibilityRole="tablist">
      {options.map(({ mode, label }) => {
        const on = value === mode;
        return (
          <Touch
            key={mode}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(mode)}
            style={[styles.switchItem, on && styles.switchItemOn]}
          >
            <Txt font="bodyBold" size={14.5} color={on ? colors.cream : colors.textBody}>
              {label}
            </Txt>
          </Touch>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inlineBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },

  identity: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  sideRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 8 },
  sideTag: { backgroundColor: '#DDF0F1', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  switchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.button,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    minHeight: touch,
  },
  avatarWrap: { width: 60, height: 60 },
  avatarBusy: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 30,
    backgroundColor: 'rgba(20,32,26,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.gold,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signInBtn: {
    backgroundColor: colors.button,
    borderRadius: radius.pill,
    paddingHorizontal: buttonSize.small.padX,
    minHeight: buttonSize.small.height,
    justifyContent: 'center',
  },

  completion: { marginTop: 12, padding: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: touch,
  },

  darkCard: {
    marginTop: 12,
    backgroundColor: colors.ink,
    borderRadius: radius.panel,
    padding: 18,
  },
  goldBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.pill,
    paddingHorizontal: buttonSize.main.padX,
    minHeight: buttonSize.main.height,
    justifyContent: 'center',
  },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 },

  hostPromo: {
    marginTop: 12,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.greenTintBorder,
    borderRadius: radius.card,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  roundGo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sectionTitle: { marginTop: 22, marginBottom: 8, marginLeft: 2 },
  group: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  tile: {
    width: '48.5%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: 14,
  },
  tileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  switch: {
    flexDirection: 'row',
    backgroundColor: colors.mist,
    borderRadius: radius.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  switchItem: {
    borderRadius: radius.pill,
    paddingHorizontal: 20,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchItemOn: {
    backgroundColor: colors.green,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },

  signOut: {
    marginTop: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingVertical: 13,
    backgroundColor: colors.surface,
  },
});
