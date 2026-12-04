import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, HandHeart } from 'phosphor-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Button, FieldError, Icon, PageHead, useAg, useAgStyles, type Ag } from '@/ag';
import { endMembership, getMembership, type MembershipDTO } from '@/api/account';
import { formatPassExpiry, isSupportActive } from '@/api/support';
import { Avatar, Body, PassOffer, PriceBreakup, PrimaryButton, Screen, ScreenHeader, Touch, Txt } from '@/components';
import { Wordmark } from '@/components/Wordmark';
import { hasRealName } from '@/lib/profile';
import { rupees, usePassPrice } from '@/lib/prices';
import { openLegal } from '@/lib/legal';
import { useI18n } from '@/i18n';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';
import { useNavClearance } from '@/components/useNavClearance';
import { formMax, radius, touch } from '@/theme';

/**
 * 08 · TOURIST PASS — the website's /support "invitation": what the pass costs and what it does,
 * the price lines, "Take the pass", and the way out to pay ₹1 per booking instead.
 */
export default function PassScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const navClear = useNavClearance();
  const router = useRouter();
  const { t } = useI18n();
  const { state, buyPass, usingApi } = useStore();
  // Where to send the guest once the pass is theirs. Set when a screen bounced them here
  // because the server refused an action for want of the fee.
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const price = usePassPrice(state.user.supportExpiresAt);
  const firstPass = !state.user.supportExpiresAt;

  const leave = () => {
    if (next) router.replace(next as never);
    else if (router.canGoBack()) router.back();
    else router.replace('/(tourist)/home');
  };

  // Nothing to buy for someone exempt (an admin, or a host whose registration settled) or whose
  // pass is active, bought or from a referral (website: no purchase while active).
  const exempt =
    state.user.role === 'admin' || (state.user.role === 'provider' && state.user.providerPaid);
  const owned = state.passLifetime || exempt || state.hasPass;

  // Opened on its own (Account -> Membership): a pass holder, or a host whose plan includes it,
  // sees their membership card, as the website's /support does. Sent here on the way to something
  // else (`next`), the screen below carries on to it.
  if (usingApi && state.signedIn && owned && !next) return <MembershipScreen />;

  const onBuy = async () => {
    setError(null);
    // Buying is a real payment against the backend, so it can fail — and until it settles the
    // server refuses bookings. Staying on this screen with the reason beats returning to a
    // booking that will be rejected again.
    if (usingApi && !state.signedIn) {
      // Come back to this screen after signing in, still carrying wherever the guest was headed.
      const back = next ? `/pass?next=${encodeURIComponent(next as string)}` : '/pass';
      router.push(`/(onboarding)/login?next=${encodeURIComponent(back)}`);
      return;
    }
    setBusy(true);
    try {
      await buyPass();
      leave();
    } catch (err) {
      // Dismissing the checkout sheet is a decision, not a fault — say nothing.
      if (!(err instanceof PaymentCancelled)) setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: navClear + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.panel} testID="support-screen">
          <View style={styles.icon}>
            <HandHeart size={26} color={c.onR} weight="bold" />
          </View>
          <Txt font="bodyBold" size={11.5} color={c.r} letterSpacing={1.6} center style={{ marginTop: 16 }}>
            {t('passEyebrow').toUpperCase()}
          </Txt>
          <Txt font="displayBlack" size={26} lineHeight={31} color={c.inkStrong} center style={{ marginTop: 4, letterSpacing: -0.5 }}>
            {t('passInviteTitle')}
          </Txt>

          {/* The price is for someone deciding; a pass holder (the website never shows them this
              page) sees only that their pass is active. */}
          {owned ? (
            <Txt font="bodySemi" size={14} lineHeight={20} color={c.inkStrong} style={{ marginTop: 20 }}>
              {t('passAmountLine')}
            </Txt>
          ) : (
            <>
              <PassOffer renewing={!firstPass} style={styles.offer} />
              <Txt size={12} lineHeight={17} color={c.ink7} style={{ marginTop: 14 }}>
                {t('passInviteBody')}
              </Txt>
              <PriceBreakup
                breakup={price}
                label={firstPass ? t('pricePassFirstYear') : t('pricePass')}
                style={{ marginTop: 10 }}
              />
            </>
          )}

          <PrimaryButton
            label={owned ? t('passActiveCta') : busy ? t('passBuying') : t('passTakeCta', { total: rupees(price.total) })}
            haptic="success"
            disabled={owned || busy}
            onPress={onBuy}
            style={{ marginTop: 24 }}
          />
          <View style={styles.reassure}>
            <Check size={11} color={c.ink7} weight="bold" />
            <Txt size={11.5} color={c.ink7}>
              {!owned
                ? t('passReassurance')
                : state.hasPass && state.passUntil && !state.passLifetime
                  ? t('passLimitedBody', { date: state.passUntil })
                  : t('passActiveBody')}
            </Txt>
          </View>

          {error ? (
            <Txt size={13} lineHeight={18} color={c.fail} center style={{ marginTop: 14 }} testID="support-error">
              {error}
            </Txt>
          ) : null}

          {owned ? null : (
            <Touch accessibilityRole="button" onPress={leave} style={{ marginTop: 12, alignSelf: 'center', minHeight: touch, justifyContent: 'center' }} testID="support-skip">
              <Txt size={12.5} color={c.ink7} style={styles.underline}>
                {t('passSkip')}
              </Txt>
            </Touch>
          )}

          <Touch
            accessibilityRole="link"
            onPress={() => void openLegal('privacy', 'Could not open the privacy policy')}
            style={{ marginTop: 10, alignSelf: 'center', minHeight: touch, justifyContent: 'center' }}
          >
            <Txt size={12} color={c.ink7} style={styles.underline}>
              {t('passPrivacy')}
            </Txt>
          </Touch>
        </View>
      </ScrollView>
    </Screen>
  );
}

/** The website's MembershipScreen (pages/Support.tsx): the eyebrow, the title and the member card. */
function MembershipScreen() {
  const { t } = useI18n();
  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={30} contentContainerStyle={{ gap: 16, paddingTop: 8 }}>
        <View testID="membership-screen">
          <PageHead eyebrow={t('agYourAccount')} title={t('agMembership')} />
        </View>
        <MemberCard />
      </Body>
    </Screen>
  );
}

/**
 * The website's MemberCard (components/Membership.tsx): the red card with the logo, Member (or
 * "Included with your business plan"), face, name and member ID, and while the pass is active since
 * / valid till / paid; then why it helps and End membership, confirmed in a sheet.
 */
function MemberCard() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { state, refreshUser } = useStore();
  const user = state.user;
  const [m, setM] = useState<MembershipDTO | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    let live = true;
    getMembership().then((d) => { if (live) setM(d); }).catch(() => {});
    return () => { live = false; };
  }, [user.supportExpiresAt]);

  const active = isSupportActive(user);
  const name = hasRealName(user.name) ? user.name : '';

  const end = async () => {
    setBusy(true);
    setErr('');
    try {
      await endMembership();
      await refreshUser();
      setAsking(false);
    } catch (e) {
      setErr((e as Error)?.message || t('axMemberError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <View style={styles.mcard} testID="membership-card">
        <LinearGradient colors={[c.r, c.rPress]} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 20 }]} />
        <View style={styles.mtop}>
          <Wordmark height={26} color={c.onR} />
          <View style={styles.mtag}>
            <Icon name="check" size={16} color={c.onR} />
            <AgText variant="small" color={c.onR} style={{ fontFamily: 'NotoSans_500Medium', fontSize: 13, lineHeight: 16 }}>
              {active ? t('axMemberVerified') : t('axMemberIncluded')}
            </AgText>
          </View>
        </View>
        <View style={styles.mwho}>
          <View>
            <Avatar uri={user.avatar} letter={name ? name.charAt(0).toUpperCase() : undefined} size={52} />
            <View style={styles.vb}><Icon name="check" size={12} color={c.r} /></View>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AgText variant="lead" color={c.onR} numberOfLines={1} style={{ fontSize: 17 }}>{name || t('profileTraveller')}</AgText>
            <AgText variant="small" color={c.onR} style={styles.msmall} testID="membership-id">{`${t('axMemberId')} ${m?.member_id || '…'}`}</AgText>
          </View>
        </View>
        {active ? (
          <View style={[styles.mfoot, { borderTopColor: c.blush2 }]}>
            <View>
              <AgText variant="small" color={c.onR} style={styles.msmall}>{t('axMemberSince')}</AgText>
              <AgText variant="lead" color={c.onR}>{formatPassExpiry(m?.since) || '—'}</AgText>
            </View>
            <View>
              <AgText variant="small" color={c.onR} style={styles.msmall}>{t('axMemberValidTill')}</AgText>
              <AgText variant="lead" color={c.onR} testID="membership-until">{formatPassExpiry(user.supportExpiresAt) ?? ''}</AgText>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <AgText variant="small" color={c.onR} style={styles.msmall}>{t('axMemberPaid')}</AgText>
              <AgText variant="lead" color={c.onR}>{m?.paid != null ? rupees(m.paid) : '—'}</AgText>
            </View>
          </View>
        ) : null}
      </View>

      {active ? (
        <>
          <AgText variant="small">{t('axMemberWhy2')}</AgText>
          <View style={{ alignSelf: 'flex-start' }}>
            <Button go label={t('axMemberEnd')} onPress={() => { setErr(''); setAsking(true); }} testID="membership-end" />
          </View>
        </>
      ) : null}

      <AgSheet visible={asking} onClose={busy ? undefined : () => setAsking(false)} title={t('axMemberEndQ')} testID="membership-end-confirm"
        footer={(
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button variant="stop" label={busy ? t('pgLoading') : t('axMemberEndYes')} disabled={busy} onPress={() => void end()} testID="membership-end-yes" />
            <Button label={t('axMemberKeep')} disabled={busy} onPress={() => setAsking(false)} testID="membership-end-keep" />
          </View>
        )}>
        <View style={{ gap: 8 }}>
          <AgText variant="small">{t('axMemberEndS')}</AgText>
          <FieldError>{err || null}</FieldError>
        </View>
      </AgSheet>
    </>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  mcard: { gap: 16, padding: 18, borderRadius: 20, overflow: 'hidden' },
  mtop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  mtag: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.rPress, flexShrink: 1 },
  mwho: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  vb: { position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.onR, borderWidth: 2, borderColor: c.r },
  msmall: { fontSize: 13, lineHeight: 18, opacity: 0.8 },
  mfoot: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, paddingTop: 12 },
  offer: { marginTop: 20, padding: 18, borderRadius: radius.card, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
  panel: {
    padding: 24,
    borderRadius: radius.hero,
    backgroundColor: c.soft,
    borderWidth: 1,
    borderColor: c.hairline,
  },
  icon: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: c.r,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reassure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 12 },
  underline: { textDecorationLine: 'underline' },
});
