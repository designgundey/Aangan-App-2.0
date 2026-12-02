import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Button, FieldError, Icon, useAg, useAgStyles, type Ag } from '@/ag';
import { ApiError } from '@/api/client';
import { PaymentUnconfirmed } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { gstDraftError, gstDraftFrom, gstPayload, type GstDraft } from '@/lib/gstin';
import { isFreeHostType, rupees, useHostPlanPrice } from '@/lib/prices';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';

import { GstDetails } from './GstDetails';
import { PriceBreakup } from './PriceBreakup';

/** Within this many days of the end, renewal opens (the server's HOST_RENEWAL_WINDOW_DAYS). */
const RENEW_SOON_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The business's yearly plan: its state and its payment actions, shared by the full Membership
 * card and the one-line pass on a dashboard listing card, so both pay the same way (the website's
 * useHostPlan in components/provider/dashboard/HostPlanCard.tsx). Pay first opens a short confirm
 * sheet: the price and the optional GST details, filled in from what was saved last time.
 */
export function useHostPlan() {
  const { t } = useI18n();
  const { state, completeProviderRegistration, renewProvider, startFreeRegistration } = useStore();
  const provider = state.provider;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [gst, setGst] = useState<GstDraft>(() => gstDraftFrom(provider));
  const [gstTried, setGstTried] = useState(false);
  const firstYear = useHostPlanPrice(provider?.role);

  const expiresAt = provider?.planExpiresAt ?? null;
  // Paying the first year is what gives a business its plan expiry.
  const registrationPending = !expiresAt;
  // The free start (server lib/hostGrace.ts): live without paying until the first bookings.
  const grace = provider?.status === 'active' || provider?.planActive ? provider?.grace ?? null : null;
  // Signed up but stopped at the payment: they can start free from here.
  const notStarted = provider?.status === 'pending_payment';
  const expiry = expiresAt ? Date.parse(expiresAt) : Number.NaN;
  const lapsed = !registrationPending && provider?.planLive === false;
  const daysLeft = Math.ceil((expiry - Date.now()) / DAY_MS);
  const soon = !registrationPending && !lapsed && daysLeft <= RENEW_SOON_DAYS;
  const until = registrationPending ? '' : new Date(expiry).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  // Before the window opens the server would answer 409, so the button is not offered at all.
  const canRenew = registrationPending || lapsed || soon;
  const paymentTitle = registrationPending ? t('hostPlanActivateTitle') : t('hostPlanRenewTitle');

  const startFree = async () => {
    setBusy(true);
    setErr(null);
    try {
      await startFreeRegistration();
    } catch (e) {
      setErr((e as Error).message || t('hostPlanPayFailed'));
    } finally {
      setBusy(false);
    }
  };

  const renew = () => {
    setErr(null);
    setGst(gstDraftFrom(provider));
    setGstTried(false);
    setConfirming(true);
  };

  const pay = async () => {
    if (busy) return;
    if (gstDraftError(gst)) { setGstTried(true); return; }
    setBusy(true);
    setErr(null);
    try {
      if (registrationPending) await completeProviderRegistration(gstPayload(gst));
      else await renewProvider(gstPayload(gst));
      setConfirming(false);
    } catch (e) {
      if (e instanceof PaymentCancelled) return;
      // The money moved but verify was lost: the store waits for the webhook, so nothing to redo.
      if (e instanceof PaymentUnconfirmed) { setConfirming(false); return; }
      // A GSTIN the server refused: keep the sheet open on it, with the server's words.
      if (e instanceof ApiError && e.code === 'invalid_gstin') setGstTried(true);
      setErr((e as Error).message || t('hostPlanPayFailed'));
    } finally {
      setBusy(false);
    }
  };

  const sheet = (
    <AgSheet visible={confirming} onClose={() => { if (!busy) setConfirming(false); }} testID="host-plan-confirm">
      <View style={{ gap: 16 }}>
        <View style={{ gap: 2, paddingRight: 44 }}>
          {provider?.businessName ? <AgText variant="eyebrow">{provider.businessName}</AgText> : null}
          <AgText variant="section" accessibilityRole="header">{paymentTitle}</AgText>
        </View>
        <PriceBreakup breakup={firstYear} label={registrationPending ? t('priceHostFirstYear') : t('priceHostRenewal')} />
        <GstDetails value={gst} onChange={setGst} showErrors={gstTried} />
        <FieldError testID="host-plan-error">{err}</FieldError>
        <Button variant="primary" go block disabled={busy} onPress={() => void pay()} testID="host-plan-pay"
          label={busy ? t('renewingPlan') : t('gstPayCta', { total: rupees(firstYear.total) })} />
      </View>
    </AgSheet>
  );

  return {
    provider, busy, err: confirming ? null : err, firstYear, registrationPending, grace, notStarted, lapsed,
    daysLeft, soon, until, canRenew, startFree, renew, sheet,
  };
}

/**
 * The yearly pass as one line on a dashboard listing card (the website's HostPassLine, prototype
 * pass.js `.lpass`): what is paid or still due, with the same Pay / Start free actions as the full
 * card. The pass belongs to the business, so the dashboard shows it once, on the first listing.
 */
export function HostPassLine() {
  const { t } = useI18n();
  const { c } = useAg();
  const styles = useAgStyles(makeStyles);
  const { provider, busy, err, firstYear, registrationPending, grace, notStarted, lapsed, soon, until, canRenew, startFree, renew, sheet } = useHostPlan();
  if (!provider) return null;
  if (isFreeHostType(provider.role) && provider.planActive) {
    return <AgText variant="small" testID="host-pass-line">{t('shopFree')}</AgText>;
  }
  const coOwner = !!provider.coOwner;
  const yearly = t('mcardYearly', { price: rupees(firstYear.base) });
  const due = lapsed || !!grace?.paused || (registrationPending && !grace && !notStarted);
  let head: string;
  let sub: string | null = null;
  if (grace) {
    head = yearly;
    sub = grace.paused
      ? t('hostPassFreePaused', { limit: grace.limit })
      : t('hostPassFreeLine', { used: grace.used, limit: grace.limit });
  } else if (notStarted || registrationPending) {
    head = yearly;
  } else if (lapsed) {
    head = t('hostPlanLapsedTitle');
  } else {
    head = t('hostPassActive', { date: until });
  }
  const showPay = !coOwner && (canRenew || !!grace);
  return (
    <View style={[styles.pass, due && styles.due]} testID="host-plan-card">
      <View style={styles.row} testID="host-plan-title">
        <Icon name="badge" size={16} color={c.r} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AgText variant="meta" color={c.ink7} style={styles.head}>{head}</AgText>
          {sub ? <AgText variant="meta" color={c.ink7}>{sub}</AgText> : null}
        </View>
      </View>
      {showPay || (notStarted && !coOwner) ? (
        <View style={styles.acts}>
          {notStarted && !coOwner ? (
            <Button size="sm" label={t('freeCta')} disabled={busy} onPress={() => void startFree()} testID="host-plan-start-free" />
          ) : null}
          {showPay ? (
            <Button size="sm" variant={due || soon ? 'primary' : 'std'} disabled={busy} onPress={renew} testID="host-plan-renew"
              label={busy ? t('renewingPlan') : t('hostPayNow')} />
          ) : null}
        </View>
      ) : null}
      {coOwner && canRenew ? <AgText variant="small" testID="host-plan-owner-pays">{t('ownersPlanMain')}</AgText> : null}
      {err ? <FieldError>{err}</FieldError> : null}
      {sheet}
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  // .ag-host-pass at phone width: a creme strip, the text full width and the actions under it;
  // blush when something is due.
  pass: { gap: 10, marginBottom: 10, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.creme2 },
  due: { backgroundColor: c.blush },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  head: { fontFamily: 'NotoSans_600SemiBold' },
  acts: { flexDirection: 'column', alignItems: 'flex-start', gap: 6 },
});
