import { useRouter } from 'expo-router';
import { CalendarCheck, CaretRight, Star, WarningCircle } from 'phosphor-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { useI18n } from '@/i18n';
import { graceLeft } from '@/lib/hostQuickFill';
import { rupees, useHostPlanPrice } from '@/lib/prices';
import { useStore } from '@/state/store';
import { radius } from '@/theme';
import { Touch } from './ui';
import { Txt } from './Txt';

const RENEW_SOON_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The host's yearly plan, worded as the website's HostPlanCard ("Membership card"): when it ends,
 * when renewal opens, and the reviews when given. Renewing is on Profile, so the card opens it.
 */
export function MembershipCard({ reviews }: { reviews?: { count: number; average: number } | null }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const { state } = useStore();
  const { t } = useI18n();
  const provider = state.provider;
  // ₹499 a year for homestays, drivers and guides, ₹99 for cafes (plus GST). Fallback only: a server
  // with one membership per listing sends `plan` on each listing (ListingMembershipCard).
  const firstYear = useHostPlanPrice(provider?.role);
  const price = rupees(firstYear.base);
  if (!provider) return null;

  // The free start (server lib/hostGrace.ts): live without paying until the first bookings.
  const grace = provider.planActive ? provider.grace ?? null : null;
  if (grace) {
    const paused = grace.paused;
    const Mark = paused ? WarningCircle : CalendarCheck;
    return (
      <Touch
        accessibilityRole="button"
        accessibilityLabel="Membership card"
        onPress={() => router.push('/profile' as never)}
        style={[styles.card, paused ? styles.lapsed : styles.free]}
        testID="membership-card"
      >
        <Mark size={22} color={paused ? c.fail : c.r} weight="bold" />
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={10.5} color={c.ink7} letterSpacing={1.2}>
            {t('graceLabel').toUpperCase()}
          </Txt>
          <Txt font="displayBold" size={16} color={c.inkStrong} style={{ marginTop: 2 }} testID="membership-grace-title">
            {paused ? t('gracePausedTitle') : t('graceTitle', { used: grace.used, limit: grace.limit })}
          </Txt>
          <Txt size={12} lineHeight={17} color={c.ink7} style={{ marginTop: 2 }}>
            {paused
              ? t('gracePausedBody', { total: rupees(firstYear.total) })
              : t('graceBody', { count: graceLeft(grace), total: rupees(firstYear.total) })}
          </Txt>
        </View>
        <CaretRight size={18} color={c.ink7} weight="bold" />
      </Touch>
    );
  }

  const expiresAt = provider.planExpiresAt ?? null;
  const pending = !expiresAt;
  const expiry = expiresAt ? Date.parse(expiresAt) : Number.NaN;
  const lapsed = !pending && !provider.planActive;
  const daysLeft = Math.ceil((expiry - Date.now()) / DAY_MS);
  const soon = !pending && !lapsed && daysLeft <= RENEW_SOON_DAYS;
  const until = pending ? '' : new Date(expiry).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const title = pending
    ? 'Activate your host plan'
    : lapsed
      ? 'Your plan has ended'
      : provider.approvalPending ? `Plan paid until ${until}` : `Live until ${until}`;
  const body = pending
    ? `${price} a year, plus 18% GST, to publish listings and start receiving booking requests.`
    : lapsed
      ? `Your listings are hidden from travellers and not taking bookings. Renew for ${price} + 18% GST to bring them back straight away.`
      : soon
        ? `Ends in ${Math.max(daysLeft, 0)} day${Math.max(daysLeft, 0) === 1 ? '' : 's'}. Renew for ${price} + 18% GST to keep your listings live.`
        : `Renewal opens 30 days before your plan ends. It is ${price} a year + 18% GST, and the new year starts when this one ends.`;
  const warn = pending || soon;
  const Icon = lapsed ? WarningCircle : CalendarCheck;

  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel="Membership card"
      onPress={() => router.push('/profile' as never)}
      style={[styles.card, lapsed ? styles.lapsed : warn ? styles.warn : null]}
      testID="membership-card"
    >
      <Icon size={22} color={lapsed ? c.fail : pending ? c.pending : c.r} weight="bold" />
      <View style={{ flex: 1 }}>
        <Txt font="bodyBold" size={10.5} color={c.ink7} letterSpacing={1.2}>
          {pending ? 'PAYMENT PENDING' : 'MEMBERSHIP CARD'}
        </Txt>
        <Txt font="displayBold" size={16} color={c.inkStrong} style={{ marginTop: 2 }}>{title}</Txt>
        <Txt size={12} lineHeight={17} color={c.ink7} style={{ marginTop: 2 }}>{body}</Txt>
        {reviews !== undefined && !pending ? (
          <View style={styles.reviews} testID="membership-reviews">
            <Star size={14} color={c.star} weight="fill" />
            <Txt font="bodyBold" size={12.5} color={c.inkStrong}>
              {reviews && reviews.count > 0
                ? `${reviews.count} review${reviews.count === 1 ? '' : 's'} · ${reviews.average} average`
                : 'No reviews yet'}
            </Txt>
          </View>
        ) : null}
      </View>
      <CaretRight size={18} color={c.ink7} weight="bold" />
    </Touch>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 15,
    borderRadius: radius.cardXs,
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.surface,
  },
  warn: { borderColor: `${c.pending}66`, backgroundColor: c.pendingBg },
  lapsed: { borderColor: c.failLine, backgroundColor: c.failBg },
  free: { borderColor: c.warmline, backgroundColor: c.cremeHi },
  reviews: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
});
