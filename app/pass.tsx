import { returnTo } from '@/lib/returnTo';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Box, Button, FieldError, Icon, PageHead, useAg, useAgStyles, type Ag } from '@/ag';
import { endMembership, getMembership, type MembershipDTO } from '@/api/account';
import { formatPassExpiry, isSupportActive } from '@/api/support';
import { Avatar, Body, Screen, ScreenHeader, Touch, Txt } from '@/components';
import { Wordmark } from '@/components/Wordmark';
import { hasRealName } from '@/lib/profile';
import { rupees, usePassPrice } from '@/lib/prices';
import { openLegal } from '@/lib/legal';
import { useI18n } from '@/i18n';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';
import { touch } from '@/theme';

/**
 * The website's /support (pages/Support.tsx): Membership with the pass card, "Take the pass", and
 * Not now. The user is re-read on arrival, so a pass the payment webhook settled while the guest
 * was away is picked up; with the pass active and somewhere to go (`next`) it carries straight on;
 * opened on its own it shows the membership card. Just paid: the "payment done" card (amount,
 * valid till) first, then Continue (or See my membership).
 */
export default function PassScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { state, buyPass, usingApi, refreshUser } = useStore();
  // Where to send the guest once the pass is theirs. Set when a screen bounced them here
  // because the server refused an action for want of the fee.
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // What was just paid, shown on the "payment done" card before anything else (null: not yet).
  const [paid, setPaid] = useState<number | null>(null);
  const price = usePassPrice(state.user.supportExpiresAt);

  // A year settled by the webhook while the guest was away must show here on arrival, or the pay
  // button stays live and invites a second charge (website Support.tsx refresh on mount).
  useEffect(() => {
    if (usingApi && state.signedIn) void refreshUser().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leave = () => {
    if (next) returnTo(router, next);
    else if (router.canGoBack()) router.back();
    else router.replace('/(tourist)/home');
  };

  // Nothing to buy for someone exempt (an admin, or a host whose registration settled) or whose
  // pass is active (website needsSupport).
  const exempt =
    state.user.role === 'admin' || (state.user.role === 'provider' && state.user.providerPaid);
  const owned = state.passLifetime || exempt || state.hasPass;

  // Pass already active and sent here on the way to something else: carry straight on.
  const forward = owned && !!next && paid === null && (!usingApi || state.signedIn);
  useEffect(() => {
    if (forward && next) returnTo(router, next);
  }, [forward, next, router]);

  if (paid !== null && state.signedIn) {
    const until = formatPassExpiry(state.user.supportExpiresAt);
    return (
      <Screen>
        <ScreenHeader />
        <Body bottomPad={30} contentContainerStyle={{ paddingTop: 8 }}>
          <PaymentDoneCard
            title={t('b3PaidTitle')}
            body={until ? t('b3PaidBody', { total: rupees(paid), until }) : t('b3PaidBodyNoDate', { total: rupees(paid) })}
            note={t('b3PaidNote')}
          >
            <Button variant="primary" go label={next ? t('b3PaidContinue') : t('b3PaidCard')} testID="payment-done-next"
              onPress={() => (next ? returnTo(router, next) : setPaid(null))} />
          </PaymentDoneCard>
        </Body>
      </Screen>
    );
  }

  // Opened on its own (Account -> Membership): a pass holder, or a host whose plan includes it,
  // sees their membership card.
  if (usingApi && state.signedIn && owned && !next) return <MembershipScreen />;
  if (forward) return <Screen><ScreenHeader /></Screen>;

  const onBuy = async () => {
    setError(null);
    if (usingApi && !state.signedIn) {
      // Come back to this screen after signing in, still carrying wherever the guest was headed.
      const back = next ? `/pass?next=${encodeURIComponent(next as string)}` : '/pass';
      router.push(`/(onboarding)/login?next=${encodeURIComponent(back)}`);
      return;
    }
    setBusy(true);
    try {
      const total = price.total;
      await buyPass();
      setPaid(total);
    } catch (err) {
      // Dismissing the checkout sheet is a decision, not a fault: say nothing. Re-read the user
      // either way, in case the payment went through after all.
      void refreshUser().catch(() => {});
      if (!(err instanceof PaymentCancelled)) setError((err as Error).message || t('b3PayError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={30} contentContainerStyle={{ gap: 16, paddingTop: 8 }}>
        <View testID="support-screen">
          <PageHead eyebrow={t('agYourAccount')} title={t('agMembership')} />
        </View>
        <PassJoinCard>
          <Button variant="primary" go block disabled={busy} onPress={() => void onBuy()} testID="support-pay"
            label={busy ? t('pgLoading') : t('passTakeCta', { total: rupees(price.total) })} />
          {error ? <FieldError testID="support-error">{error}</FieldError> : null}
          <Button variant="text" center label={t('agNotNow')} onPress={leave} testID="support-skip" style={{ alignSelf: 'center' }} />
        </PassJoinCard>
        <Touch
          accessibilityRole="link"
          onPress={() => void openLegal('privacy', 'Could not open the privacy policy')}
          style={{ alignSelf: 'center', minHeight: touch, justifyContent: 'center' }}
        >
          <Txt size={12} style={{ textDecorationLine: 'underline' }}>{t('passPrivacy')}</Txt>
        </Touch>
      </Body>
    </Screen>
  );
}

/** The website's PassJoinCard (components/Membership.tsx): Membership, Member, what it gives. */
function PassJoinCard({ children }: { children: React.ReactNode }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const checks = [t('b3PassVt1'), t('b3PassVt2'), t('b3PassVt3'), t('b3PassGst')];
  return (
    <Box style={{ gap: 12 }} testID="pass-offer">
      <View style={styles.ptop}>
        <View style={styles.pbadge}><Icon name="badge" size={22} color={c.onR} /></View>
        <View style={{ flex: 1 }}>
          <AgText variant="eyebrow">{t('agMembership')}</AgText>
          <AgText variant="section">{t('b3PassMember')}</AgText>
        </View>
      </View>
      <AgText variant="small">{t('b3PassOffer')}</AgText>
      <View style={{ gap: 6 }}>
        {checks.map((x) => (
          <View key={x} style={styles.pcheck}>
            <Icon name="check" size={16} color={c.r} />
            <AgText variant="small" style={{ flex: 1 }}>{x}</AgText>
          </View>
        ))}
      </View>
      {children}
    </Box>
  );
}

/** The website's PaymentDoneCard: the blush card with the tick, title, body, the paid line and the button. */
function PaymentDoneCard({ title, body, note, children }: { title: string; body: string; note: string; children: React.ReactNode }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <Box tone="blush" style={styles.done} testID="support-paid">
      <View style={styles.big} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon name="check" size={30} color={c.onR} />
      </View>
      <AgText variant="pageTitle" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{title}</AgText>
      <AgText variant="body" style={{ textAlign: 'center' }}>{body}</AgText>
      <View style={styles.paid} testID="payment-done-note">
        <Icon name="check" size={14} color={c.ok} />
        <AgText variant="small" color={c.ok}>{note}</AgText>
      </View>
      {children}
    </Box>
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
  ptop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pbadge: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: c.r },
  pcheck: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  done: { alignItems: 'center', gap: 12, paddingVertical: 28 },
  big: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: c.r },
  paid: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: c.okBg },
});
