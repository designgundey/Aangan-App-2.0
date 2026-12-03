import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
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
  Touch,
  Txt,
} from '@/components';
import { formatRange, inr } from '@/data/search';
import { isApiEnabled } from '@/api/client';
import { fetchMyPlans, type TripPlan } from '@/api/plans';
import { PlanCard } from '@/components/plans/PlanCard';
import { useAudience } from '@/lib/audience';
import { useI18n } from '@/i18n';
import { payableAmount } from '@/lib/discount';
import { useStore, type Booking } from '@/state/store';
import { gutter, radius, useLayout, touch } from '@/theme';
import { AgText, Icon, PageHead, useAg, useAgStyles, type Ag, type AgColours } from '@/ag';

/** 12 · MY TRIPS */
export default function TripsScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const { state, syncBookings } = useStore();
  // Trip plans this person joined or posted (website MyTrips: hidden on the business side).
  const business = useAudience().side === 'business';
  const [plans, setPlans] = useState<{ joined: TripPlan[]; mine: TripPlan[] }>({ joined: [], mine: [] });
  useFocusEffect(
    useCallback(() => {
      if (!state.signedIn || !isApiEnabled()) return;
      fetchMyPlans().then((m) => setPlans({ joined: m.joined, mine: m.mine })).catch(() => {});
    }, [state.signedIn, state.user.id])
  );
  const swap = (np: TripPlan) => setPlans((p) => ({
    joined: p.joined.map((x) => (x.id === np.id ? np : x)),
    mine: p.mine.map((x) => (x.id === np.id ? np : x)),
  }));
  const hasPlans = !business && (plans.joined.length > 0 || plans.mine.length > 0);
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
        <PageHead eyebrow={t('tripsEyebrow')} title={t('tripsTitle')} sub={t('tripsLead')} />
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
        {/* As the website: no bookings but trip plans, so the plans below stand in for the empty box. */}
        {state.bookings.length === 0 && hasPlans ? null : list.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 28, gap: 6 }} testID="trips-empty">
            <Txt font="displayBold" size={17} color={c.inkStrong}>{t('tripsEmptyTitle')}</Txt>
            <Txt size={13} color={c.inkMuted} center>{t('tripsEmpty')}</Txt>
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
            <Compass size={18} color={c.r} weight="bold" />
            <Txt font="displayBold" size={17} color={c.inkStrong}>{t('tripsExploreMore')}</Txt>
          </View>
          <View style={styles.exploreGrid}>
            {([
              [t('tripsExploreHomestays'), '/category/homestay', Compass],
              [t('tripsExploreDrivers'), '/category/driver', Phone],
              [t('tripsExploreCafes'), '/category/cafe', Storefront],
              [t('tripsExploreEvents'), '/category/event', Ticket],
            ] as const).map(([label, href, Icon]) => (
              <Touch key={href} accessibilityRole="link" onPress={() => router.push(href as never)} style={styles.exploreTile}>
                <View style={styles.exploreIcon}><Icon size={18} color={c.r} /></View>
                <Txt font="displayBold" size={13.5} color={c.inkStrong}>{label}</Txt>
              </Touch>
            ))}
          </View>
        </View>

        {hasPlans && plans.joined.length > 0 ? (
          <View style={{ gap: 12, marginTop: 6 }} testID="trips-joined-plans">
            <View style={styles.eyebrow}>
              <Icon name="t_trip" size={20} color={c.r} />
              <AgText variant="section" accessibilityRole="header">{t('plTjH')}</AgText>
            </View>
            {plans.joined.map((p) => <PlanCard key={p.id} plan={p} onChange={swap} />)}
          </View>
        ) : null}
        {hasPlans && plans.mine.length > 0 ? (
          <View style={{ gap: 12, marginTop: 6 }} testID="trips-my-plans">
            <AgText variant="section" accessibilityRole="header">{t('plTjMy')}</AgText>
            {plans.mine.map((p) => <PlanCard key={p.id} plan={p} onChange={swap} />)}
          </View>
        ) : null}
      </Body>
    </Screen>
  );
}

function TripCard({ booking, onReviewed }: { booking: Booking; onReviewed?: () => void }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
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
          <Star size={13} color={c.onR} weight="fill" />
          <Txt font="bodyBold" size={12} color={c.onR}>{t('afterTripRate')}</Txt>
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
              <Badge label={t('statusConfirmed')} background={c.onR} color={c.rPress} />
              <Txt mono size={10.5} color="rgba(255,255,255,0.78)">
                {booking.code}
              </Txt>
            </View>
            <Txt font="displayBold" size={16} color={c.onR} style={{ marginTop: 9 }}>
              {booking.title}
            </Txt>
            <Txt size={13} color="rgba(255,255,255,0.88)" style={{ marginTop: 3 }}>
              {booking.subtitle}
            </Txt>
            {/* The details people look for, on a lighter panel so they read at a glance. */}
            <View style={styles.details}>
              {booking.dates ? (
                <View style={styles.detailRow}>
                  <Txt size={12.5} color="rgba(255,255,255,0.78)">{t('tripDates')}</Txt>
                  <Txt font="bodyBold" size={12.5} color={c.onR}>{booking.dates}</Txt>
                </View>
              ) : null}
              <View style={styles.detailRow}>
                <Txt size={12.5} color="rgba(255,255,255,0.78)">{t('payAtStayShort')}</Txt>
                <Txt font="bodyBold" size={12.5} color={c.onR}>
                  {inr(payableAmount(booking.amount, booking.appliedDiscount))}
                </Txt>
              </View>
            </View>
            {/* The whole card opens the confirmation screen, where Call, WhatsApp and Directions
                are real buttons. Two button-shaped boxes here looked tappable and only ever opened
                that screen, so they are one plain row saying so. */}
            <Txt font="bodySemi" size={12} color={c.onR} style={{ marginTop: 14 }}>
              {t('tripOpenHint')} →
            </Txt>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={t('cancelBooking')}
              onPress={() => setCancelOpen(true)}
              style={styles.cancelLink}
            >
              <Txt font="bodySemi" size={11.5} color={'rgba(255,255,255,0.78)'} center>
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
              background={booking.status === 'accepted' ? c.soft : c.failBg}
              color={booking.status === 'accepted' ? c.r : c.fail}
            />
            <Txt size={11} color={c.inkFaint}>
              {t('tripBookedOn', { date: sentOn })}
            </Txt>
          </View>
          <Txt font="displayBold" size={15} style={{ marginTop: 9 }}>
            {booking.title}
          </Txt>
          <Txt size={12} color={c.inkMuted} style={{ marginTop: 2 }}>
            {booking.subtitle}
          </Txt>
          <Txt size={11.5} color={booking.status === 'accepted' ? c.r : c.inkFaint} style={{ marginTop: 9 }}>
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
          <Txt size={11} color={c.inkFaint}>
            {booking.dates}
          </Txt>
        </View>
        <Txt font="displayBold" size={15} style={{ marginTop: 9 }}>
          {booking.title}
        </Txt>
        <Txt size={12} color={c.inkMuted} style={{ marginTop: 2 }}>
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
        background={c.hairline}
        color={c.inkMuted}
      />
      <Txt font="displayBold" size={15} style={{ marginTop: 9 }} color={c.inkMuted}>
        {booking.title}
      </Txt>
      <Txt size={12} color={c.inkFaint} style={{ marginTop: 2 }}>
        {booking.subtitle}
      </Txt>
      {isCancelled ? (
        <Txt size={11.5} color={c.inkFaint} style={{ marginTop: 7 }}>
          {t('cancelledHostTold')}
        </Txt>
      ) : null}
    </Card>
  );
}

/** Flat colours from the theme: total a soft tint, upcoming the accent's blush, completed the ok green. */
const statTones = (c: AgColours) => ({
  total: { bg: c.rTint, ink: c.rPress },
  upcoming: { bg: c.blush2, ink: c.rPress },
  completed: { bg: c.okBg, ink: c.ok },
});

type StatTone = 'total' | 'upcoming' | 'completed';

function TripStat({
  value,
  label,
  tone,
  active,
  onPress,
}: {
  value: number;
  label: string;
  tone: StatTone;
  active: boolean;
  onPress: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c: theme } = useAg();
  const c = statTones(theme)[tone];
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

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  afterTrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -4 },
  ratePill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: c.r, minHeight: touch },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  header: { paddingHorizontal: gutter, paddingTop: 6 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  exploreGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  exploreTile: { flexBasis: '47%', flexGrow: 1, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
  exploreIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  summary: { flexDirection: 'row', gap: 8, marginTop: 14 },
  summaryWide: { maxWidth: 430 },
  summaryCard: { flex: 1, minHeight: 70, paddingHorizontal: 11, paddingVertical: 10, borderRadius: radius.card },
  summaryOn: { borderWidth: 2, borderColor: c.r },
  details: {
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    gap: 6,
  },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  card: { paddingHorizontal: 17, paddingVertical: 15 },
  // The confirmed booking is a brand band: the accent with white on it.
  darkCard: {
    backgroundColor: c.r,
    borderRadius: radius.card,
    paddingHorizontal: 17,
    paddingVertical: 15,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cancelLink: { marginTop: 10, paddingVertical: 4, minHeight: touch, justifyContent: 'center' },
});
