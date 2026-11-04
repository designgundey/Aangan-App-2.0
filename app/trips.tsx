import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ArrowRight, Star } from 'phosphor-react-native';
import { StyleSheet, View } from 'react-native';

import {
  Badge,
  Body,
  CancelBookingSheet,
  Card,
  MyDeliveries,
  PrimaryButton,
  ReviewSheet,
  ShareStoryButton,
  Screen,
  ScreenHeader,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { formatRange, inr } from '@/data/search';
import { sightCount, type TripPlan } from '@/lib/tripPlanner';
import { useI18n } from '@/i18n';
import { payableAmount } from '@/lib/discount';
import { useStore, type Booking } from '@/state/store';
import { colors, gutter, radius, useLayout } from '@/theme';

/** 12 · MY TRIPS */
export default function TripsScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { state, syncBookings } = useStore();
  const plans = state.plans ?? [];
  // The three cards double as the filter, as on the website's My Trips.
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'completed'>('all');
  const { isWide } = useLayout();

  const { upcoming, past, completed } = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    // A trip is over when it checks out, not when it checks in: someone mid-stay is not "past".
    const endOf = (booking: Booking) => booking.checkOut ?? booking.checkIn;
    const active = state.bookings.filter(
      (booking) =>
        (booking.status === 'confirmed' ||
          booking.status === 'accepted' ||
          booking.status === 'pending' ||
          booking.status === 'ticket') &&
        (!endOf(booking) || new Date(endOf(booking)!) >= startOfToday),
    );
    const completedTrips = state.bookings.filter(
      (booking) =>
        booking.status !== 'cancelled' &&
        booking.status !== 'declined' &&
        (booking.completed || (!!endOf(booking) && new Date(endOf(booking)!) < startOfToday)),
    );
    const closed = state.bookings.filter(
      (booking) => booking.status === 'cancelled' || booking.status === 'declined' || completedTrips.includes(booking),
    );
    return { upcoming: active, past: closed, completed: completedTrips };
  }, [state.bookings]);
  const list = filter === 'upcoming' ? upcoming : filter === 'completed' ? completed : [...upcoming, ...past];

  return (
    <Screen>
      <ScreenHeader />
      <View style={styles.header}>
        <Txt font="displayBlack" size={24} style={{ letterSpacing: -0.5 }}>
          {t('tripsTitle')}
        </Txt>
        <View style={[styles.summary, isWide && styles.summaryWide]}>
          <TripStat value={state.bookings.length} label={t('tripsTotal')} tone="total"
            active={filter === 'all'} onPress={() => setFilter('all')} />
          <TripStat value={upcoming.length} label={t('tabUpcoming')} tone="upcoming"
            active={filter === 'upcoming'} onPress={() => setFilter('upcoming')} />
          <TripStat value={completed.length} label={t('tripsCompleted')} tone="completed"
            active={filter === 'completed'} onPress={() => setFilter('completed')} />
        </View>
      </View>

      <Body bottomPad={30} contentContainerStyle={{ gap: 12, paddingTop: 14 }}>
        {list.length === 0 ? (
          <Txt size={13} color={colors.textMuted} center style={{ paddingVertical: 40 }}>
            {t('tripsEmpty')}
          </Txt>
        ) : (
          list.map((b) => <TripCard key={b.id} booking={b} onReviewed={() => void syncBookings().catch(() => {})} />)
        )}

        {filter !== 'completed' && list.length > 0 ? (
          <Txt font="bodySemi" size={12} color={colors.green} center style={{ paddingVertical: 4 }}>
            {t('addDeal')}
          </Txt>
        ) : null}

        <MyDeliveries />

        {filter !== 'completed' ? (
          <View style={{ gap: 10, marginTop: 6 }}>
            <Slab>{t('planSavedHeading')}</Slab>
            {plans.length === 0 ? (
              <Txt size={12.5} color={colors.textFaint}>
                {t('planSavedEmpty')}
              </Txt>
            ) : (
              plans.map((p) => <PlanCard key={p.id} plan={p} />)
            )}
            <PrimaryButton label={t('planCtaTitle')} onPress={() => router.push('/plan' as never)} />
          </View>
        ) : null}
      </Body>
    </Screen>
  );
}

/** A saved itinerary: tapping it reopens the planner on that plan. */
function PlanCard({ plan }: { plan: TripPlan }) {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={`${t('planOpen')}: ${plan.title}`}
      onPress={() => router.push(`/plan?id=${plan.id}` as never)}
    >
      <Card style={styles.card}>
        <Txt font="displayBold" size={15}>
          {plan.title}
        </Txt>
        <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
          {formatRange(plan.input.checkIn, plan.input.checkOut)} · {plan.days.length} days ·{' '}
          {sightCount(plan)} places
        </Txt>
      </Card>
    </Touch>
  );
}

function TripCard({ booking, onReviewed }: { booking: Booking; onReviewed?: () => void }) {
  const router = useRouter();
  const { t } = useI18n();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [rated, setRated] = useState(false);

  // Board, after completion: a review with a suggestion for aangan, then share the trip story.
  const afterTrip = booking.completed ? (
    <View style={styles.afterTrip} testID={`after-trip-${booking.id}`}>
      {!booking.reviewed && !rated ? (
        <Touch accessibilityRole="button" onPress={() => setRateOpen(true)} style={styles.ratePill} testID={`rate-trip-${booking.id}`}>
          <Star size={13} color="#FFFFFF" weight="fill" />
          <Txt font="bodyBold" size={12} color="#FFFFFF">{t('afterTripRate')}</Txt>
        </Touch>
      ) : null}
      <ShareStoryButton place={booking.title} />
      <ReviewSheet
        listingId={booking.subjectId}
        listingTitle={booking.title}
        bookingId={booking.id}
        visible={rateOpen}
        onClose={() => setRateOpen(false)}
        onPosted={() => {
          setRated(true);
          onReviewed?.();
        }}
        onNeedsPass={() => router.push('/pass')}
      />
    </View>
  ) : null;

  if (booking.status === 'confirmed') {
    return (
      <>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={booking.title}
          onPress={() => router.push(`/confirmed/${booking.id}`)}
        >
          <View style={styles.darkCard}>
            <View style={styles.rowBetween}>
              <Badge label={t('statusConfirmed')} background={colors.lime} color={colors.limeInk} />
              <Txt mono size={10.5} color={colors.sage}>
                {booking.code}
              </Txt>
            </View>
            <Txt font="displayBold" size={16} color={colors.cream} style={{ marginTop: 9 }}>
              {booking.title}
            </Txt>
            <Txt size={13} color="rgba(255,255,255,0.88)" style={{ marginTop: 3 }}>
              {booking.subtitle}
            </Txt>
            {/* The details people look for, on a lighter panel so they read at a glance. */}
            <View style={styles.details}>
              {booking.dates ? (
                <View style={styles.detailRow}>
                  <Txt size={12.5} color={colors.sage}>{t('tripDates')}</Txt>
                  <Txt font="bodyBold" size={12.5} color={colors.cream}>{booking.dates}</Txt>
                </View>
              ) : null}
              <View style={styles.detailRow}>
                <Txt size={12.5} color={colors.sage}>{t('payAtStayShort')}</Txt>
                <Txt font="bodyBold" size={12.5} color={colors.cream}>
                  {inr(payableAmount(booking.amount, booking.appliedDiscount))}
                </Txt>
              </View>
            </View>
            {/* The whole card opens the confirmation screen, where Call, WhatsApp and Directions
                are real buttons. Two button-shaped boxes here looked tappable and only ever opened
                that screen, so they are one plain row saying so. */}
            <Txt font="bodySemi" size={12} color={colors.lime} style={{ marginTop: 14 }}>
              {t('tripOpenHint')} →
            </Txt>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={t('cancelBooking')}
              onPress={() => setCancelOpen(true)}
              style={styles.cancelLink}
            >
              <Txt font="bodySemi" size={11.5} color={colors.textOnDarkMuted} center>
                {t('cancelBooking')}
              </Txt>
            </Touch>
          </View>
        </Touch>

        {afterTrip}
        <CancelBookingSheet
          booking={booking}
          visible={cancelOpen}
          onClose={() => setCancelOpen(false)}
        />
      </>
    );
  }

  // `accepted` (the host said yes, the booking is not yet confirmed) used to fall through to the
  // last branch below and be drawn as DECLINED.
  if (booking.status === 'pending' || booking.status === 'accepted') {
    const sentAt = new Date(booking.createdAt).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
    return (
      <Touch
        accessibilityRole="button"
        accessibilityLabel={booking.title}
        onPress={() => router.push(`/request-sent/${booking.id}`)}
      >
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <Badge
              label={booking.status === 'accepted' ? t('statusAcceptedConfirm') : t('statusAwaiting')}
              background={booking.status === 'accepted' ? colors.greenTint : colors.orangeSoft}
              color={booking.status === 'accepted' ? colors.green : colors.orangeInk}
            />
            <Txt size={11} color={colors.textFaint}>
              sent {sentAt}
            </Txt>
          </View>
          <Txt font="displayBold" size={15} style={{ marginTop: 9 }}>
            {booking.title}
          </Txt>
          <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
            {booking.subtitle}
          </Txt>
          <Txt size={11.5} color={booking.status === 'accepted' ? colors.green : colors.textFaint} style={{ marginTop: 9 }}>
            {booking.status === 'accepted'
              ? t('stepHostAcceptedMeta')
              : `${booking.providerFirstName ?? ''} ${t('usuallyConfirms').toLowerCase()}`}
          </Txt>
        </Card>
      </Touch>
    );
  }

  if (booking.status === 'ticket') {
    return (
      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Badge label={t('statusTicket')} />
          <Txt size={11} color={colors.textFaint}>
            {booking.dates}
          </Txt>
        </View>
        <Txt font="displayBold" size={15} style={{ marginTop: 9 }}>
          {booking.title}
        </Txt>
        <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
          {booking.subtitle}
        </Txt>
      </Card>
    );
  }

  const isCancelled = booking.status === 'cancelled';

  return (
    <Card style={styles.card}>
      <Badge
        label={isCancelled ? t('statusCancelled') : t('statusDeclined')}
        background={colors.border}
        color={colors.textMuted}
      />
      <Txt font="displayBold" size={15} style={{ marginTop: 9 }} color={colors.textMuted}>
        {booking.title}
      </Txt>
      <Txt size={12} color={colors.textFaint} style={{ marginTop: 2 }}>
        {booking.subtitle}
      </Txt>
      {isCancelled ? (
        <Txt size={11.5} color={colors.textFaint} style={{ marginTop: 7 }}>
          {t('cancelledHostTold')}
        </Txt>
      ) : null}
    </Card>
  );
}

/** Flat colours, as on the website: total light teal, upcoming middle teal, completed light green. */
const STAT_TONES = {
  total: { bg: '#DDF0F1', ink: '#0E4A4F' },
  upcoming: { bg: '#8FCFD3', ink: '#083A3E' },
  completed: { bg: '#DDF3E1', ink: '#1E5A2E' },
} as const;

function TripStat({
  value,
  label,
  tone,
  active,
  onPress,
}: {
  value: number;
  label: string;
  tone: keyof typeof STAT_TONES;
  active: boolean;
  onPress: () => void;
}) {
  const c = STAT_TONES[tone];
  return (
    <Touch
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${label} ${value}`}
      onPress={onPress}
      testID={`trip-stat-${tone}`}
      style={[styles.summaryCard, { backgroundColor: c.bg }, active && styles.summaryOn]}
    >
      <View style={styles.rowBetween}>
        <Txt font="bodyBold" size={11} lineHeight={14} color={c.ink} numberOfLines={2} style={{ flex: 1 }}>
          {label}
        </Txt>
        <ArrowRight size={13} weight="bold" color={c.ink} />
      </View>
      <Txt font="displayBlack" size={22} color={c.ink} style={{ marginTop: 4 }}>
        {value}
      </Txt>
    </Touch>
  );
}

const styles = StyleSheet.create({
  afterTrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -4 },
  ratePill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.button },
  header: { paddingHorizontal: gutter, paddingTop: 6 },
  summary: { flexDirection: 'row', gap: 8, marginTop: 14 },
  summaryWide: { maxWidth: 430 },
  summaryCard: { flex: 1, minHeight: 70, paddingHorizontal: 11, paddingVertical: 10, borderRadius: radius.card },
  summaryOn: { borderWidth: 2, borderColor: colors.button },
  details: {
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    gap: 6,
  },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  card: { paddingHorizontal: 17, paddingVertical: 15 },
  darkCard: {
    backgroundColor: colors.ink,
    borderRadius: radius.card,
    paddingHorizontal: 17,
    paddingVertical: 15,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cancelLink: { marginTop: 10, paddingVertical: 4 },
});
