import { useRouter } from 'expo-router';
import { CalendarCheck, CaretRight, Star, WarningCircle } from 'phosphor-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Box, MenuIcon, Press, useAg } from '@/ag';
import { useI18n } from '@/i18n';
import { graceLeft } from '@/lib/hostQuickFill';
import { rupees, useHostPlanPrice } from '@/lib/prices';
import { useStore } from '@/state/store';

const RENEW_SOON_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The host's yearly plan, laid out and worded as the website's HostPlanCard ("Membership card"):
 * an icon, the eyebrow, when it ends or what is due, when renewal opens, and the reviews when
 * given. Lapsed or paused turns the card blush. Paying is on Profile, so the card opens it.
 */
export function MembershipCard({ reviews }: { reviews?: { count: number; average: number } | null }) {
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
  const expiresAt = provider.planExpiresAt ?? null;
  const pending = !expiresAt;
  const expiry = expiresAt ? Date.parse(expiresAt) : Number.NaN;
  const lapsed = !pending && !provider.planActive;
  const daysLeft = Math.ceil((expiry - Date.now()) / DAY_MS);
  const soon = !pending && !lapsed && daysLeft <= RENEW_SOON_DAYS;
  const until = pending ? '' : new Date(expiry).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  // Lapsed or paused needs attention (blush); everything else is the plain creme panel.
  const alarm = grace ? grace.paused : lapsed;

  const eyebrow = grace ? t('graceLabel') : pending ? t('listingsStatusPending') : t('pdPlanLabel');
  const title = grace
    ? grace.paused ? t('gracePausedTitle') : t('graceTitle', { used: grace.used, limit: grace.limit })
    : pending
      ? t('gatePayTitle')
      : lapsed
        ? t('hostPlanLapsedTitle')
        : provider.approvalPending ? t('pdPlanPaidUntil', { date: until }) : t('hostPlanLiveTitle', { date: until });
  const days = Math.max(daysLeft, 0);
  const body = grace
    ? grace.paused
      ? t('gracePausedBody', { total: rupees(firstYear.total) })
      : t('graceBody', { count: graceLeft(grace), total: rupees(firstYear.total) })
    : pending
      ? t('pdPlanActivateBody', { price })
      : lapsed
        ? t('pdPlanLapsedBody', { price })
        : soon
          ? t(days === 1 ? 'pdPlanEndsSoonOne' : 'pdPlanEndsSoon', { count: days, price })
          : t('pdPlanRenewBody', { price });
  const Mark = alarm ? WarningCircle : CalendarCheck;

  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={`${eyebrow}. ${title}`}
      onPress={() => router.push('/profile' as never)}
      testID="membership-card"
    >
      <Box tone={alarm ? 'blush' : undefined}>
        <View style={styles.row}>
          <MenuIcon icon={<Mark size={20} color={alarm ? c.fail : c.r} weight="bold" />} />
          <View style={styles.body}>
            <AgText variant="eyebrow">{eyebrow}</AgText>
            <AgText variant="boxTitle" testID={grace ? 'membership-grace-title' : undefined}>{title}</AgText>
            <AgText variant="small">{body}</AgText>
            {reviews !== undefined && !pending && !grace ? (
              <View style={styles.reviews} testID="membership-reviews">
                <Star size={15} color={c.star} weight="fill" />
                <AgText variant="meta" color={c.inkStrong}>
                  {reviews && reviews.count > 0
                    ? t(reviews.count === 1 ? 'pdPlanReviewsOne' : 'pdPlanReviews', { count: reviews.count, average: reviews.average })
                    : t('pdPlanNoReviews')}
                </AgText>
              </View>
            ) : null}
          </View>
          <CaretRight size={18} color={c.inkMuted} weight="bold" />
        </View>
      </Box>
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  reviews: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
});
