import { CalendarCheck, CrownSimple, Storefront, WarningCircle } from 'phosphor-react-native';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import * as apiEndpoints from '@/api/endpoints';
import type { ListingPlanDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { rupees, type PriceBreakup as Breakup } from '@/lib/prices';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';
import { colors, radius, touch } from '@/theme';

import { PriceBreakup } from './PriceBreakup';
import { Sheet } from './Sheet';
import { Txt } from './Txt';
import { PrimaryButton, Touch } from './ui';

/** Renewal opens this many days before the year ends (the server's HOST_RENEWAL_WINDOW_DAYS). */
const RENEW_SOON_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const TYPE_LABEL: Record<string, string> = {
  homestay: 'Homestay', driver: 'Driver', guide: 'Guide', cafe: 'Cafe', shop: 'Local shop',
};

/** Whether the server sent per-listing plans (older servers do not; fall back to MembershipCard). */
export const hasListingPlans = (listings: { plan?: ListingPlanDTO }[]) => listings.some((l) => !!l.plan);

/**
 * Each listing's membership card (one yearly membership per listing, 2026-11-25). Paid: "aangan
 * member", the card number, the type and valid until. On the free start: bookings used of the
 * free ones, then the yearly price. Lapsed: says so, with Renew. A local shop lists free. Pay opens
 * the price breakup for this listing and pays `listing_plan` / `listing_renewal` against its id.
 * Same as the website's components/provider/dashboard/ListingMembershipCard.tsx (no GSTIN field:
 * the app has none yet).
 */
export function ListingMembershipCard({ listing, onPaid }: {
  listing: { id?: string; title?: string; type?: string; plan?: ListingPlanDTO };
  onPaid: () => void | Promise<void>;
}) {
  const { t } = useI18n();
  const { state, syncProvider } = useStore();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const plan = listing.plan;
  const id = listing.id;
  if (!plan || !id) return null;

  if (plan.needed === false) {
    if (!plan.free) return null;
    return (
      <View style={[styles.card, styles.free]} testID={`membership-${id}`}>
        <Storefront size={20} color={colors.pine} weight="bold" />
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={13.5} color={colors.ink}>{t('shopFree')}</Txt>
          <Txt size={12} lineHeight={17} color={colors.inkSoft} style={{ marginTop: 2 }}>{t('shopFreeBody')}</Txt>
        </View>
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
  const typeLabel = TYPE_LABEL[listing.type ?? ''] ?? listing.type ?? '';
  const breakup: Breakup = { ...plan.price, gst_rate: 18, platform_fee_rate: 0 };

  let heading: string;
  let line: string;
  if (plan.member) {
    heading = t('mcardMember');
    const days = Math.max(daysLeft, 0);
    line = `${typeLabel} · ${t('mcardValid', { date: until })}${soon ? ` · ${days === 1 ? t('mcardEndsInOne') : t('mcardEndsIn', { count: days })}` : ''}`;
  } else if (plan.lapsed) {
    heading = t('mcardLapsed');
    line = t('mcardLapsedBody', { date: until });
  } else if (plan.grace) {
    heading = t('mcardFree');
    line = plan.grace.paused
      ? t('mcardFreePaused', { limit: plan.grace.limit, total })
      : t('mcardFreeBody', { used: plan.grace.used, limit: plan.grace.limit, total });
  } else {
    heading = t('mcardFree');
    line = t('mcardPrice', { total });
  }
  const Icon = plan.member ? CrownSimple : due ? WarningCircle : CalendarCheck;

  const refresh = async () => {
    await Promise.all([Promise.resolve(onPaid()), syncProvider().catch(() => {})]);
  };

  const pay = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await apiEndpoints.payListingPlan(id, flow, plan.price.total, {
        name: state.provider?.businessName || state.user.name,
        contact: state.user.phone,
      });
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
      setError((err as Error).message || t('mcardFailed'));
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, plan.member ? styles.member : due ? styles.due : styles.free]} testID={`membership-${id}`}>
      <Icon size={20} color={plan.member ? '#7a5d00' : due ? colors.flag : colors.pine} weight={plan.member ? 'fill' : 'bold'} />
      <View style={{ flex: 1 }}>
        <View style={styles.head}>
          <Txt font="bodyBold" size={13.5} color={colors.ink} style={{ flexShrink: 1 }}>{heading}</Txt>
          {plan.member_no ? (
            <Txt font="bodyBold" size={11} color={colors.inkSoft} letterSpacing={0.6} testID={`membership-no-${id}`}>
              {plan.member_no}
            </Txt>
          ) : null}
        </View>
        <Txt size={12} lineHeight={17} color={colors.inkSoft} style={{ marginTop: 2 }}>{line}</Txt>
        {canPay ? (
          <Touch
            accessibilityRole="button"
            accessibilityLabel={firstYear ? t('mcardPay', { total }) : t('mcardRenew', { total })}
            onPress={() => { setError(null); setConfirming(true); }}
            disabled={busy}
            style={[styles.payBtn, !(due || soon || firstYear) && styles.payBtnQuiet]}
            testID={`membership-pay-${id}`}
          >
            <Txt font="bodyBold" size={12.5} color={due || soon || firstYear ? colors.cream : colors.ink}>
              {busy ? t('renewingPlan') : firstYear ? t('mcardPay', { total }) : t('mcardRenew', { total })}
            </Txt>
          </Touch>
        ) : null}
        {coOwner && payable ? (
          <Txt size={11.5} color={colors.inkSoft} style={{ marginTop: 6 }} testID={`membership-owner-pays-${id}`}>
            {t('mcardMainOwner')}
          </Txt>
        ) : null}
        {error && !confirming ? (
          <Txt size={12} color={colors.danger} style={{ marginTop: 6 }}>{error}</Txt>
        ) : null}
      </View>

      <Sheet
        visible={confirming}
        onClose={() => { if (!busy) setConfirming(false); }}
        title={firstYear ? t('mcardPayTitle', { name: listing.title ?? '' }) : t('mcardRenewTitle')}
      >
        <Txt size={12.5} color={colors.textMuted}>
          {[listing.title, typeLabel].filter(Boolean).join(' · ')}
        </Txt>
        <PriceBreakup
          breakup={breakup}
          label={firstYear ? t('priceHostFirstYear') : t('priceHostRenewal')}
          style={{ marginTop: 12 }}
        />
        {error ? (
          <Txt size={12.5} color={colors.danger} style={{ marginTop: 10 }} testID="host-plan-error">{error}</Txt>
        ) : null}
        <PrimaryButton
          label={busy ? t('renewingPlan') : t('mcardPay', { total })}
          haptic="success"
          disabled={busy}
          onPress={() => void pay()}
          style={{ marginTop: 16 }}
        />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: radius.cardXs,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  member: { borderColor: 'rgba(240,185,11,0.4)', backgroundColor: 'rgba(240,185,11,0.1)' },
  due: { borderColor: 'rgba(196,46,46,0.3)', backgroundColor: 'rgba(196,46,46,0.05)' },
  free: { borderColor: 'rgba(133,111,64,0.3)', backgroundColor: 'rgba(133,111,64,0.05)' },
  payBtn: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.chip,
    backgroundColor: colors.button,
    minHeight: touch,
    justifyContent: 'center',
  },
  payBtnQuiet: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
});
