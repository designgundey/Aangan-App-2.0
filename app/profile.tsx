import { useRouter } from 'expo-router';
import React from 'react';
import { Linking, View } from 'react-native';

import { accentOf, AgText, Box, Button, Icon, IconButton, MenuIcon, MenuRow, PageHead, PALETTES, Status, useAg, useAgTheme } from '@/ag';
import { formatPassExpiry } from '@/api/support';
import { Wordmark } from '@/components/Wordmark';
import { Avatar, Body, Screen } from '@/components';
import { mix as mixColour } from '@/lib/businessTheme';
import { isFreeHostType, rupees, useHostPlanPrice, usePassPrice } from '@/lib/prices';
import { hasRealName } from '@/lib/profile';
import { LANGUAGE_META, useI18n } from '@/i18n';
import { useStore } from '@/state/store';

/** "+918012345678" -> "+91 8012345678", as the website writes a number. */
const shownPhone = (p?: string | null) => (p && /^\+91\d{10}$/.test(p) ? `+91 ${p.slice(3)}` : p || '');

/**
 * 14 · ACCOUNT, as the website's Account tab (pages/TouristDashboard.tsx): who you are, the menu
 * (profile, theme colour, traveller dashboard, membership), the business card, then the help card.
 * Always reachable, so a signed-out visitor gets the guest version with a Log in button. In
 * Business mode the business is up top (host name and photo, Live / Pending review) and the menu
 * opens with the business dashboard, business profile and listings; the card switches back to
 * travelling. The traveller dashboard opens as its own screen (/traveller-dashboard); Log out,
 * Delete account and blocked people live on Profile (/edit-profile). Language opens its own screen
 * (/language), as the website's /dashboard?s=language. Notifications are the header bell; the
 * policies are in the help card.
 */
export default function ProfileScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { state, usingApi } = useStore();

  // On the no-server demo there is no account to sign into, so the demo persona stands in.
  const user = !usingApi || state.signedIn ? state.user : null;
  const provider = state.provider;
  const biz = state.mode === 'provider' && !!user && !!provider;
  // Live = travellers can find it: active, the same rule as the website.
  const live = provider ? (provider.status ? provider.status === 'active' : provider.planActive) : false;
  const passOn = !!user?.supportExpiresAt && Date.parse(user.supportExpiresAt) > Date.now();

  const headName = biz ? provider!.hostName || provider!.businessName : user && hasRealName(user.name) ? user.name : '';
  const headPhoto = biz ? provider!.hostAvatar || user?.avatar : user?.avatar;

  return (
    <Screen>
      <Body padded={false} bottomPad={28} contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 16, gap: 16 }}>
        <PageHead eyebrow={t('agYourAccount')} title={t('agTabAccount')} />

        {/* Who you are */}
        <Box testID={user ? 'account-me' : 'account-guest'}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar uri={headPhoto} letter={headName ? headName.trim().charAt(0).toUpperCase() : undefined} size={64} />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <AgText variant="boxTitle" numberOfLines={1}>{headName || t('profileTraveller')}</AgText>
              {biz ? (
                <Status tone={live ? 'ok' : 'pending'} testID="account-mode" style={{ alignSelf: 'flex-start' }}>
                  {live ? t('acLive') : t('acPendingReview')}
                </Status>
              ) : user ? (
                passOn ? (
                  <Status tone="ok" testID="account-mode" style={{ alignSelf: 'flex-start' }}>{`✓ ${t('acPassTitle')}`}</Status>
                ) : (
                  <AgText variant="small" testID="account-mode">
                    {user.phone ? t('acSignedWa') : user.email ? t('acSignedGg') : t('profileTraveller')}
                  </AgText>
                )
              ) : (
                <AgText variant="small">{t('acNotIn')}</AgText>
              )}
            </View>
          </View>
          {!user ? (
            <Button go label={t('agLogin')} onPress={() => router.push('/(onboarding)/login?next=%2Fprofile' as never)} testID="account-login" />
          ) : null}
        </Box>

        <AccountMenu signedIn={!!user} biz={biz} live={live} passOn={passOn} />

        {biz ? <TravelCard /> : <BusinessCard live={live} />}

        <AccountFoot />
      </Body>
    </Screen>
  );
}

/**
 * The website's menu card, in its order: in Business mode the business dashboard, business profile
 * and listings first; then Profile, Theme colour (with its swatches), Language, Traveller dashboard (traveller
 * side only) and Membership (the pass, or the business plan in Business mode).
 */
function AccountMenu({ signedIn, biz, live, passOn }: { signedIn: boolean; biz: boolean; live: boolean; passOn: boolean }) {
  const router = useRouter();
  const { t, lang } = useI18n();
  const { c } = useAg();
  const { theme } = useAgTheme();
  const { state } = useStore();
  const provider = state.provider;
  const pal = PALETTES.find((p) => p.key === theme);
  const accent = accentOf(theme);
  const go = (to: string) => () => router.push(to as never);
  const arrow = <Icon name="arrowne" size={18} color={c.inkFaint} />;
  const pass = usePassPrice(state.user.supportExpiresAt);
  const planPrice = useHostPlanPrice(provider?.role);

  // Business mode: Membership is the business's yearly plan, not the traveller pass.
  const planYear = rupees(planPrice.base);
  const planUntil = formatPassExpiry(provider?.planExpiresAt) ?? '';
  const planSub = !biz || !provider ? undefined
    : isFreeHostType(provider.role) ? t('acPlanFree')
    : !provider.planExpiresAt ? t('acPlanStart', { price: planYear })
    : provider.planLive ? t('acPlanUntil', { date: planUntil })
    : t('acPlanEnded', { price: planYear });
  const tdash = '/traveller-dashboard';

  return (
    <Box style={{ gap: 0, paddingVertical: 4 }} testID="account-menu">
      {biz ? (
        <>
          <MenuRow icon="t_dash" title={t('agBusinessDashboard')} sub={live ? t('acLive') : t('acPendingReview')} right={arrow}
            onPress={go('/(provider)/dashboard')} testID="account-business-dashboard" />
          <MenuRow icon="bag" title={t('hpOpen')} sub={provider?.businessName || undefined} right={arrow}
            onPress={go('/provider/profile')} testID="account-business-profile" />
          <MenuRow icon="home" title={t('listingsTitle')} right={arrow} onPress={go('/provider/listings')} testID="account-my-listings" />
        </>
      ) : null}
      <MenuRow icon="person" title={t('acProfile')} sub={signedIn ? shownPhone(state.user.phone) || undefined : undefined} right={arrow}
        onPress={go(signedIn ? '/edit-profile' : '/(onboarding)/login?next=%2Fedit-profile')} testID="account-edit-profile" />
      <MenuRow icon="sun" title={t('agThemeTitle')} sub={pal ? `${pal.name} · ${pal.en}` : accent} onPress={go('/theme')} testID="account-theme"
        right={(
          <View style={{ flexDirection: 'row', paddingLeft: 4, marginRight: 4 }}>
            {/* The palette's own dark and light shades (mixing targets, not page colours), as on the Theme screen. */}
            {[accent, mixColour(accent, '#0B0A08', 0.68), mixColour(accent, '#FFFFFF', 0.86)].map((col, i) => (
              <View key={i} style={{ width: 14, height: 14, marginLeft: i ? -4 : 0, borderRadius: 7, borderWidth: 2, borderColor: c.creme, backgroundColor: col }} />
            ))}
          </View>
        )} />
      <MenuRow icon="globe" title={t('axLanguage')} sub={LANGUAGE_META[lang].nativeName} right={arrow} onPress={go('/language')} testID="account-language" />
      {!biz ? (
        <MenuRow icon="t_trip" title={t('acTdash')} right={arrow} testID="account-traveller-dashboard"
          onPress={go(signedIn ? tdash : `/(onboarding)/login?next=${encodeURIComponent(tdash)}`)} />
      ) : null}
      {biz ? (
        <MenuRow icon="badge" title={t('agBusinessMembership')} sub={planSub} right={arrow} last
          onPress={go('/(provider)/dashboard')} testID="account-plan" />
      ) : (
        <MenuRow icon="badge" title={t('agMembership')} right={arrow} last onPress={go('/pass')} testID="account-pass"
          sub={passOn ? `${t('acPassTitle')} · ${t('acActive')}` : t('acGetPass', { price: rupees(pass.total) })} />
      )}
    </Box>
  );
}

/** "Going somewhere?": Business mode's way back to travelling (the website's biz card). */
function TravelCard() {
  const { t } = useI18n();
  const { setMode } = useStore();
  return (
    <View style={{ gap: 8 }}>
      <AgText variant="eyebrow">{t('agGoingSomewhere')}</AgText>
      <Box tone="blush" testID="account-business-card">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <MenuIcon icon="t_trip" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <AgText variant="lead">{t('profileTraveller')}</AgText>
            <AgText variant="small">{t('agTravelBoxSub')}</AgText>
          </View>
        </View>
        <Button go label={t('agSwitchTraveller')} onPress={() => setMode('tourist')} testID="account-switch-traveller" />
      </Box>
    </View>
  );
}

/** "For businesses": a host's business with its Live / Pending review tag, or the way to list one. */
function BusinessCard({ live }: { live: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  const { state, setMode } = useStore();
  const provider = state.provider;
  return (
    <View style={{ gap: 8 }}>
      <AgText variant="eyebrow">{t('agForBusinesses')}</AgText>
      <Box tone="blush" testID="account-business-card">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <MenuIcon icon="bag" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <AgText variant="lead" numberOfLines={1}>
              {provider ? provider.businessName || t('profileHost') : t('agBizStart')}
            </AgText>
            <AgText variant="small">{provider ? t('agBusinessDashboard') : t('agBizBoxSub')}</AgText>
          </View>
          {provider ? (
            <Status tone={live ? 'ok' : 'pending'} testID="account-business-status">
              {live ? t('acLive') : t('acPendingReview')}
            </Status>
          ) : null}
        </View>
        {provider ? (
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
      {/* The website's four links, in its order: About, Know Studio 1947, Travel responsibly, Policies. */}
      <View>
        <MenuRow title={t('agAboutAangan')} right={arrow} onPress={() => router.push('/about' as never)} testID="account-about" />
        <MenuRow title={t('pgKnowStudio')} right={arrow} onPress={() => void Linking.openURL('https://www.1947.io')} />
        <MenuRow title={t('pgTravelResp')} right={arrow} onPress={() => router.push('/responsible' as never)} />
        <MenuRow title={t('agPolicies')} right={arrow} onPress={() => router.push('/legal')} last />
      </View>
      <AgText variant="small">
        {t('agHelp1')} <AgText variant="small" color={c.inkStrong} style={{ fontFamily: 'NotoSans_600SemiBold' }}>+91 90932 77919</AgText>
        {'\n'}{t('agCallHours')}
        {'\n'}{t('pgHelp2')}{' '}
        <AgText variant="small" color={c.inkStrong} style={{ fontFamily: 'NotoSans_600SemiBold' }} accessibilityRole="link"
          onPress={() => void Linking.openURL('mailto:aanganerp@gmail.com')} testID="account-help-email">aanganerp@gmail.com</AgText>
      </AgText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button size="sm" icon="phone" label={t('agCall')} accessibilityLabel={t('pgCallUs', { phone: '+91 90932 77919' })}
          onPress={() => void Linking.openURL('tel:+919093277919')} testID="account-help" />
        <Button size="sm" icon="mail" label={t('pgEmail')} accessibilityLabel={t('pgEmailUs', { email: 'aanganerp@gmail.com' })}
          onPress={() => void Linking.openURL('mailto:aanganerp@gmail.com')} />
        <IconButton label={t('pgFollowInsta')} icon="insta" onPress={() => void Linking.openURL('https://www.instagram.com/aanganerp?dlrf=MWRnZ2tneHBqM2JiaQ%3D%3D')} />
        <IconButton label={t('pgFollowFb')} icon="fb" onPress={() => void Linking.openURL('https://www.facebook.com/profile.php?id=61594349938326')} />
      </View>
    </Box>
  );
}
