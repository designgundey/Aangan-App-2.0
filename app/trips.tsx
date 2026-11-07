import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ArrowRight, Compass, Phone, Star, Storefront, Ticket } from 'phosphor-react-native';
import { StyleSheet, View } from 'react-native';

import {
  Badge,
  Body,
  CancelBookingSheet,
  Card,
  MyDeliveries,
  FilterPill,
  PrimaryButton,
  SecondaryButton,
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
import { colors, gutter, radius, useLayout, touch } from '@/theme';

/** 12 · MY TRIPS */
export default function TripsScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { state, syncBookings } = useStore();
  const plans = state.plans ?? [];
  // The three cards double as the filter, as on the website's My Trips.
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'completed' | 'cancelled'>('all');
  const { isWide } = useLayout();

  const { upcoming, past, completed, cancelled } = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    // A trip is over when it checks out, not when it checks in: someone mid-stay is not "past".
    const endOf = (booking: Booking) => booking.checkOut ?? booking.checkIn;
    // Same rule as the server (lib/travellerDashboard.ts isCompleted) and the website's My Trips:
    // only a confirmed booking is completed, once its last day has gone by or when it has no date.
    // A request the host never answered is not a completed trip. Everything else that is not
    // cancelled is still ahead, so the cards add up to the total.
    const isCompleted = (b: Booking) =>
      b.completed === true ||
      ((b.status === 'confirmed' || b.status === 'ticket') && (!endOf(b) || new Date(endOf(b)!) < startOfToday));
    const isCancelled = (b: Booking) => b.status === 'cancelled' || b.status === 'declined';
    const completedTrips = state.bookings.filter((b) => !isCancelled(b) && isCompleted(b));
    const cancelledTrips = state.bookings.filter(isCancelled);
    const active = state.bookings.filter((b) => !isCancelled(b) && !isCompleted(b));
    return { upcoming: active, past: [...completedTrips, ...cancelledTrips], completed: completedTrips, cancelled: cancelledTrips };
  }, [state.bookings]);
  const list = filter === 'upcoming' ? upcoming : filter === 'completed' ? completed : filter === 'cancelled' ? cancelled : [...upcoming, ...past];

  return (
    <Screen>
      <ScreenHeader />
      <View style={styles.header}>
        <View style={styles.eyebrow}>
          <Ticket size={13} color={colors.flag} weight="bold" />
          <Txt font="bodyBold" size={11} color={colors.flag} letterSpacing={1.4}>
            {t('tripsEyebrow').toUpperCase()}
          </Txt>
        </View>
        <Txt font="displayBlack" size={24} style={{ letterSpacing: -0.5, marginTop: 4 }}>
          {t('tripsTitle')}
        </Txt>
        <Txt size={13} lineHeight={19} color={colors.textMuted} style={{ marginTop: 4 }}>
          {t('tripsLead')}
        </Txt>
        <View style={[styles.summary, isWide && styles.summaryWide]}>
          <TripStat value={state.bookings.length} label={t('tripsTotal')} tone="total"
            active={filter === 'all'} onPress={() => setFilter('all')} />
          <TripStat value={upcoming.length} label={t('tabUpcoming')} tone="upcoming"
            active={filter === 'upcoming'} onPress={() => setFilter('upcoming')} />
          <TripStat value={completed.length} label={t('tripsCompleted')} tone="completed"
            active={filter === 'completed'} onPress={() => setFilter('completed')} />
        </View>
        {/* The website's tabs, with counts, under the three cards. */}
        <View style={styles.tabs} testID="trips-tabs">
          {([
            ['all', t('tripsTabAll'), state.bookings.length],
            ['upcoming', t('tabUpcoming'), upcoming.length],
            ['completed', t('tripsCompleted'), completed.length],
            ['cancelled', t('tripsTabCancelled'), cancelled.length],
          ] as const).map(([key, label, count]) => (
            <FilterPill key={key} label={`${label} (${count})`} active={filter === key} onPress={() => setFilter(key)} />
          ))}
        </View>
      </View>

      <Body bottomPad={30} contentContainerStyle={{ gap: 12, paddingTop: 14 }}>
        {list.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 28, gap: 6 }} testID="trips-empty">
            <Txt font="displayBold" size={17} color={colors.ink}>{t('tripsEmptyTitle')}</Txt>
            <Txt size={13} color={colors.textMuted} center>{t('tripsEmpty')}</Txt>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <PrimaryButton label={t('tripsBrowseHomestays')} onPress={() => router.push('/category/homestay' as never)} />
              <SecondaryButton label={t('tripsFindDriver')} onPress={() => router.push('/category/driver' as never)} />
            </View>
          </View>
        ) : (
          list.map((b) => <TripCard key={b.id} booking={b} onReviewed={() => void syncBookings().catch(() => {})} />)
        )}

        <MyDeliveries />

        {/* The website's "Explore more in Darjeeling" under the trips. */}
        <View style={{ marginTop: 10 }} testID="trips-explore-more">
          <View style={styles.eyebrow}>
            <Compass size={18} color={colors.pine} weight="bold" />
            <Txt font="displayBold" size={17} color={colors.ink}>{t('tripsExploreMore')}</Txt>
          </View>
          <View style={styles.exploreGrid}>
            {([
              [t('tripsExploreHomestays'), '/category/homestay', Compass],
              [t('tripsExploreDrivers'), '/category/driver', Phone],
              [t('tripsExploreCafes'), '/category/cafe', Storefront],
              [t('tripsExploreEvents'), '/category/event', Ticket],
            ] as const).map(([label, href, Icon]) => (
              <Touch key={href} accessibilityRole="link" onPress={() => router.push(href as never)} style={styles.exploreTile}>
                <View style={styles.exploreIcon}><Icon size={18} color={colors.pine} /></View>
                <Txt font="displayBold" size={13.5} color={colors.ink}>{label}</Txt>
              </Touch>
            ))}
          </View>
        </View>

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
    // The day it was asked for, as the website's "Booked": a time alone hides an old request.
    const sentOn = new Date(booking.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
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
              {t('tripBookedOn', { date: sentOn })}
            </Txt>
          </View>
          <Txt font="displayBold" size={15} style={{ marginTop: 9 }}>
            {booking.title}
          </Txt>
          <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
            {booking.subtitle}
          </Txt>
          <Txt size={11.5} color={booking.status === 'accepted' ? colors.green : colors.textFaint} style={{ marginTop: 9 }}>
            {booking.status === 'accepted' ? t('tripAcceptedNote') : t('tripWaitingNote')}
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
  ratePill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.button, minHeight: touch },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  header: { paddingHorizontal: gutter, paddingTop: 6 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  exploreGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  exploreTile: { flexBasis: '47%', flexGrow: 1, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  exploreIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.mist, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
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
  cancelLink: { marginTop: 10, paddingVertical: 4, minHeight: touch, justifyContent: 'center' },
});
