import { CalendarCheck } from 'phosphor-react-native/src/icons/CalendarCheck';
import { Star } from 'phosphor-react-native/src/icons/Star';
import { WarningCircle } from 'phosphor-react-native/src/icons/WarningCircle';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Box, Button, FieldError, MenuIcon, useAg } from '@/ag';
import { useI18n } from '@/i18n';
import { graceLeft } from '@/lib/hostQuickFill';
import { isFreeHostType, rupees } from '@/lib/prices';

import { useHostPlan } from './HostPassLine';
import { PriceBreakup } from './PriceBreakup';

/**
 * The host's yearly plan, laid out, worded and paid as the website's HostPlanCard ("Membership
 * card"): an icon, the eyebrow, when it ends or what is due, the reviews when given, then the
 * price and Pay / Start free once payment is due (renewal opens 30 days before the end). Pay opens
 * the confirm sheet with the price and the optional GST details (useHostPlan). Lapsed or paused
 * turns the card blush. A co-owner is told the main owner pays.
 */
export function MembershipCard({ reviews }: { reviews?: { count: number; average: number } | null }) {
  const { c } = useAg();
  const { t } = useI18n();
  const { provider, busy, err, firstYear, registrationPending: pending, grace, notStarted, lapsed, daysLeft, soon, until, canRenew, startFree, renew, sheet } = useHostPlan();
  if (!provider) return null;
  const price = rupees(firstYear.base);

  if (isFreeHostType(provider.role) && provider.planActive) {
    return (
      <Box testID="membership-card">
        <AgText variant="eyebrow">{t('pdPlanLabel')}</AgText>
        <AgText variant="lead">{t('shopFree')}</AgText>
        <AgText variant="small">{t('shopFreeBody')}</AgText>
      </Box>
    );
  }

  // Lapsed or paused needs attention (blush); everything else is the plain creme panel.
  const alarm = lapsed || !!grace?.paused;
  const coOwner = !!provider.coOwner;

  const eyebrow = grace ? t('graceLabel') : pending ? t('listingsStatusPending') : t('pdPlanLabel');
  const title = grace
    ? grace.paused ? t('gracePausedTitle') : t('graceTitle', { used: grace.used, limit: grace.limit })
    : notStarted
      ? t('startFreeTitle')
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
    : notStarted
      ? t('startFreeBody', { total: rupees(firstYear.total) })
      : pending
        ? t('pdPlanActivateBody', { price })
        : lapsed
          ? t('pdPlanLapsedBody', { price })
          : soon
            ? t(days === 1 ? 'pdPlanEndsSoonOne' : 'pdPlanEndsSoon', { count: days, price })
            : t('pdPlanRenewBody', { price });
  const Mark = alarm ? WarningCircle : CalendarCheck;
  const total = rupees(firstYear.total);

  return (
    <Box tone={alarm ? 'blush' : undefined} testID="membership-card">
      <View style={styles.row}>
        <MenuIcon icon={<Mark size={20} color={alarm ? c.fail : c.r} weight="bold" />} />
        <View style={styles.body}>
          <AgText variant="eyebrow">{eyebrow}</AgText>
          <AgText variant="boxTitle" testID={grace ? 'membership-grace-title' : 'host-plan-title'}>{title}</AgText>
          <AgText variant="small">{body}</AgText>
          {reviews !== undefined && !pending ? (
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
      </View>
      {err ? <FieldError>{err}</FieldError> : null}
      {canRenew && coOwner ? <AgText variant="small" testID="host-plan-owner-pays">{t('ownersPlanMain')}</AgText> : null}
      {canRenew && !coOwner ? (
        <PriceBreakup breakup={firstYear} label={pending ? t('priceHostFirstYear') : t('priceHostRenewal')} />
      ) : null}
      {(notStarted || canRenew) && !coOwner ? (
        <View style={styles.acts}>
          {notStarted ? (
            <Button variant="primary" go label={t('freeCta')} disabled={busy} onPress={() => void startFree()} testID="host-plan-start-free" />
          ) : null}
          {canRenew ? (
            <Button
              variant={notStarted ? 'std' : 'primary'}
              go={!notStarted}
              disabled={busy}
              onPress={renew}
              testID="host-plan-renew"
              label={busy
                ? t('renewingPlan')
                : grace ? t('gstPayCta', { total }) : pending ? t('hostPlanActivateCta', { total }) : t('mcardRenew', { total })}
            />
          ) : null}
        </View>
      ) : null}
      {sheet}
    </Box>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  reviews: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
