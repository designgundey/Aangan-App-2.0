import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Button, FieldError, Icon, useAg, useAgStyles, type Ag } from '@/ag';
import * as apiEndpoints from '@/api/endpoints';
import type { ListingPlanDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { gstDraftError, gstDraftFrom, gstPayload, type GstDraft } from '@/lib/gstin';
import { rupees, type PriceBreakup as Breakup } from '@/lib/prices';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';

import { ApiError } from '@/api/client';

import { GstDetails } from './GstDetails';
import { PriceBreakup } from './PriceBreakup';

/** Renewal opens this many days before the year ends (the server's HOST_RENEWAL_WINDOW_DAYS). */
const RENEW_SOON_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const TYPE_LABEL: Record<string, string> = {
  homestay: 'Homestay', driver: 'Driver', guide: 'Guide', cafe: 'Cafe', shop: 'Local shop',
};

/** The card number in a monospace face, as on the website (host.css .ag-host-mcard .no). */
const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

/** The accent at an alpha (0 to 1), for the member card's wash; `fallback` when it is not plain hex. */
const withAlpha = (hex: string, alpha: number, fallback: string) =>
  /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${Math.round(alpha * 255).toString(16).padStart(2, '0')}` : fallback;

/** Whether the server sent per-listing plans (older servers do not; fall back to MembershipCard). */
export const hasListingPlans = (listings: { plan?: ListingPlanDTO }[]) => listings.some((l) => !!l.plan);

/**
 * Each listing's membership card (one yearly membership per listing, 2026-11-25), laid out as the
 * website's components/provider/dashboard/ListingMembershipCard.tsx (host.css .ag-host-mcard).
 * Paid: "aangan member", the card number, the type and valid until. On the free start (every
 * listing starts there: sign-up asks for no payment): the good news first, then bookings used of
 * the free ones and the yearly price. Lapsed: says so, with Renew. A local shop lists free. Pay
 * opens a sheet with the price breakup for this listing and pays `listing_plan` /
 * `listing_renewal` against its id (Razorpay order, checkout, verify), with the optional GST
 * details (GstDetails), filled in from what the business saved at its last payment.
 */
export function ListingMembershipCard({ listing, onPaid }: {
  listing: { id?: string; title?: string; type?: string; plan?: ListingPlanDTO };
  onPaid: () => void | Promise<void>;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { state, syncProvider } = useStore();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gst, setGst] = useState<GstDraft>(() => gstDraftFrom(state.provider));
  const [gstTried, setGstTried] = useState(false);
  const plan = listing.plan;
  const id = listing.id;
  if (!plan || !id) return null;

  if (plan.needed === false) {
    if (!plan.free) return null;
    return (
      <View style={styles.card} testID={`membership-${id}`}>
        <View style={styles.row}>
          <View style={styles.brand}>
            <Icon name="badge" size={16} color={c.r} />
            <AgText variant="eyebrow" style={{ flexShrink: 1 }}>{t('shopFree')}</AgText>
          </View>
        </View>
        <AgText variant="meta" color={c.ink7}>{t('shopFreeBody')}</AgText>
      </View>
    );
  }

  const coOwner = !!state.provider?.coOwner;
  const expiry = plan.expires_at ? Date.parse(plan.expires_at) : Number.NaN;
  const daysLeft = Math.ceil((expiry - Date.now()) / DAY_MS);
  const until = Number.isNaN(expiry) ? '' : new Date(expiry).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const firstYear = plan.on_free_start || !plan.expires_at;
  const soon = plan.member && daysLeft <= RENEW_SOON_DAYS;
  const payable = firstYear || plan.lapsed || soon;
  // Before the renewal window the server refuses a second year, so Renew is not offered.
  const canPay = !coOwner && payable;
  const due = plan.lapsed || !!plan.grace?.paused;
  const flow = firstYear ? 'listing_plan' : 'listing_renewal';
  const total = rupees(plan.price.total);
  const price = rupees(plan.price.base);
  const typeLabel = TYPE_LABEL[listing.type ?? ''] ?? listing.type ?? '';
  const breakup: Breakup = { ...plan.price, gst_rate: 18, platform_fee_rate: 0 };
  const title = firstYear ? t('mcardPayTitle', { name: listing.title ?? '' }) : t('mcardRenewTitle');

  // The state as a heading: member and lapsed in the accent capitals (web .brand), the free start
  // and the yearly price as a sentence that wraps (web .title).
  let heading: string;
  let line: React.ReactNode;
  if (plan.member) {
    heading = t('mcardMember');
    const days = Math.max(daysLeft, 0);
    line = (
      <>
        {`${typeLabel} · ${t('mcardValid', { date: until })}`}
        {soon ? (
          <>
            {' · '}
            <AgText variant="meta" style={styles.bold}>{days === 1 ? t('mcardEndsInOne') : t('mcardEndsIn', { count: days })}</AgText>
          </>
        ) : null}
      </>
    );
  } else if (plan.lapsed) {
    heading = t('mcardLapsed');
    line = t('mcardLapsedBody', { date: until });
  } else if (plan.grace) {
    // Sign-up asks for no payment, so this card is where the pass is first offered: it opens with
    // the good news (the free start, or the free bookings used well), and the price comes after.
    const { used, limit } = plan.grace;
    if (plan.grace.paused) {
      heading = t('mcardCheerDone', { limit });
      line = t('mcardCheerDoneBody', { price });
    } else {
      heading = t('mcardCheer', { limit });
      line = t('mcardCheerBody', { used, limit, price });
    }
  } else {
    heading = t('mcardYearly', { price });
    line = t('mcardGstAdded');
  }
  const brand = plan.member || plan.lapsed;

  const refresh = async () => {
    await Promise.all([Promise.resolve(onPaid()), syncProvider().catch(() => {})]);
  };

  const open = () => {
    setError(null);
    setGst(gstDraftFrom(state.provider));
    setGstTried(false);
    setConfirming(true);
  };

  const pay = async () => {
    if (busy) return;
    if (gstDraftError(gst)) { setGstTried(true); return; }
    setBusy(true);
    setError(null);
    try {
      await apiEndpoints.payListingPlan(id, flow, plan.price.total, {
        name: state.provider?.businessName || state.user.name,
        contact: state.user.phone,
      }, gstPayload(gst));
      setConfirming(false);
      await refresh();
    } catch (err) {
      if (err instanceof PaymentCancelled) return;
      // The money moved but verify was lost: the webhook settles it, so re-read rather than
      // inviting a second payment.
      if (err instanceof apiEndpoints.PaymentUnconfirmed) {
        setConfirming(false);
        await refresh();
        return;
      }
      // A GSTIN the server refused: keep the sheet open on it, with the server's words.
      if (err instanceof ApiError && err.code === 'invalid_gstin') setGstTried(true);
      setError((err as Error).message || t('mcardFailed'));
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, due && styles.due, plan.member && styles.member]} testID={`membership-${id}`}>
      {plan.member ? (
        <LinearGradient
          colors={[withAlpha(c.r, 0.22, c.rTint), withAlpha(c.r, 0.06, c.rTint), c.creme2]}
          locations={[0, 0.6, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View style={styles.row}>
        <View style={brand ? styles.brand : styles.title}>
          <View style={brand ? null : styles.titleIcon}>
            <Icon name="badge" size={16} color={c.r} />
          </View>
          {brand ? (
            <AgText variant="eyebrow" style={{ flexShrink: 1 }}>{heading}</AgText>
          ) : (
            <AgText variant="label" style={styles.titleText}>{heading}</AgText>
          )}
        </View>
        {plan.member_no ? (
          <AgText variant="label" style={styles.no} numberOfLines={1} testID={`membership-no-${id}`}>{plan.member_no}</AgText>
        ) : null}
      </View>
      <AgText variant="meta" color={c.ink7}>{line}</AgText>
      {canPay ? (
        <Button
          size="sm"
          variant={due || soon || firstYear ? 'primary' : 'std'}
          label={busy ? t('renewingPlan') : firstYear ? t('hostPayNow') : t('mcardRenew', { total })}
          accessibilityLabel={firstYear ? t('mcardPay', { total }) : t('mcardRenew', { total })}
          onPress={open}
          disabled={busy}
          testID={`membership-pay-${id}`}
        />
      ) : null}
      {coOwner && payable ? (
        <AgText variant="small" testID={`membership-owner-pays-${id}`}>{t('mcardMainOwner')}</AgText>
      ) : null}
      {error && !confirming ? <FieldError>{error}</FieldError> : null}

      <AgSheet visible={confirming} onClose={() => { if (!busy) setConfirming(false); }} testID="host-plan-confirm">
        <View style={{ gap: 16 }}>
          <View style={{ gap: 2, paddingRight: 44 }}>
            <AgText variant="eyebrow">{[listing.title, typeLabel].filter(Boolean).join(' · ')}</AgText>
            <AgText variant="section" accessibilityRole="header">{title}</AgText>
          </View>
          <PriceBreakup breakup={breakup} label={firstYear ? t('priceHostFirstYear') : t('priceHostRenewal')} />
          <GstDetails value={gst} onChange={setGst} showErrors={gstTried} />
          <FieldError testID="host-plan-error">{error}</FieldError>
          <Button
            variant="primary"
            go
            block
            label={busy ? t('renewingPlan') : t('mcardPay', { total })}
            disabled={busy}
            onPress={() => void pay()}
            testID="host-plan-pay"
          />
        </View>
      </AgSheet>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: {
    position: 'relative',
    gap: 6,
    marginBottom: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.creme2,
    overflow: 'hidden',
  },
  member: { borderColor: withAlpha(c.r, 0.45, c.blush2) },
  due: { backgroundColor: c.blush },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minWidth: 0 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  title: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, flex: 1, minWidth: 0 },
  titleIcon: { marginTop: 2 },
  titleText: { flex: 1, fontFamily: 'NotoSans_600SemiBold', fontSize: 14, lineHeight: 20 },
  no: { flexShrink: 0, fontFamily: MONO, fontSize: 13, lineHeight: 16, letterSpacing: 1, color: c.inkStrong },
  bold: { fontFamily: 'NotoSans_600SemiBold', color: c.ink7 },
});
