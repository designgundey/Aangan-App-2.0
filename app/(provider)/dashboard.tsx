import { Redirect, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CalendarBlank, CaretRight, CheckCircle, CurrencyInr, MapPin, Car, Star, UsersThree } from 'phosphor-react-native';

import { myProvider, providerStats, type ProviderStatsDTO } from '@/api/endpoints';
import type { ProviderDTO } from '@/api/types';
import { ApprovalNotice, Body, BusinessProfileCard, DeliveryRequestsPanel, HostFeedbackCard, HostPageCard, HostReviewsCard, Card, RequestCard, Screen, Touch, Txt } from '@/components';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';
import { PointsRules } from '@/components/PointsRules';
import { ListingFilterChips } from '@/components/ListingFilterChips';
import { useMyListings } from '@/data/useMyListings';
import { isFinished, isOngoing, isUpcoming, sumGuests } from '@/lib/tripMessages';
import { hostPointsRows } from '@/lib/pointsRules';

type DashboardKind = 'guide' | 'driver' | 'business';

const PALETTES = {
  guide: { accent: '#1777B8', tint: '#E7F3FC', soft: '#A8D5F3', icon: '#0D5F99' },
  driver: { accent: '#BE2E83', tint: '#FCE8F4', soft: '#F3A8D2', icon: '#981C64' },
  business: { accent: '#22834C', tint: '#E8F7EC', soft: '#ABE8B9', icon: '#176537' },
} as const;

export default function ProviderDashboard() {
  const { state, syncProviderInbox, usingApi } = useStore();
  const provider = state.provider;

  useEffect(() => {
    if (usingApi && state.signedIn) void syncProviderInbox().catch(() => {});
  }, [usingApi, state.signedIn, syncProviderInbox]);

  if (!state.hydrated) return null;
  if (!provider?.planActive) return <Redirect href="/provider/join" />;

  const kind: DashboardKind =
    provider.role === 'guide' ? 'guide' : provider.role === 'driver' ? 'driver' : 'business';
  return <RoleDashboard kind={kind} />;
}

function RoleDashboard({ kind }: { kind: DashboardKind }) {
  const router = useRouter();
  const { state, pendingRequests } = useStore();
  const [remoteStats, setRemoteStats] = useState<ProviderStatsDTO | null>(null);
  const [me, setMe] = useState<ProviderDTO | null>(null);
  const palette = PALETTES[kind];
  const provider = state.provider!;
  // One listing at a time, as the website's "All listings" chips: the figures and requests
  // below follow it. Null is every listing.
  const { listings } = useMyListings();
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = listings.find((l) => l.id === activeId) ?? null;

  useEffect(() => {
    if (!state.signedIn) return;
    const controller = new AbortController();
    providerStats(controller.signal).then(setRemoteStats).catch(() => {});
    myProvider(controller.signal).then(setMe).catch(() => {});
    return () => controller.abort();
  }, [state.signedIn]);

  const bookings = state.providerRequests;
  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  // Waiting on the host or on payment: the website's "Upcoming" / "Ongoing".
  const upcoming = bookings.filter((b) => b.status === 'accepted' || b.status === 'pending');
  const coveredGuests = confirmed.reduce((total, booking) => total + (booking.guests ?? 1), 0);
  const revenue = state.providerStats.revenue;
  // Points come from the server (lib/hostStats.ts): completed bookings, reviews, verified, full profile.
  const points = String(remoteStats?.points ?? 0);
  const title = kind === 'guide' ? 'Guide dashboard' : kind === 'driver' ? 'Driver dashboard' : 'Business dashboard';
  const roleName =
    provider.role === 'cafe' ? 'Café / restaurant' : provider.role === 'shop' ? 'Shop' : provider.role === 'guide' ? 'Guide' : provider.role === 'driver' ? 'Driver' : 'Homestay';

  // The board's figures per host type, the same as the website dashboard. The server counts
  // finished, ongoing (in progress today) and upcoming trips by India dates; older servers fall
  // back to the local inbox.
  const stats = useMemo(() => {
    // For one listing the server totals do not apply: count that listing's own bookings with the
    // same rules (lib/tripMessages.ts = server lib/hostStats.ts). Km and places stay whole-business.
    const mine = active ? bookings.filter((b) => b.subjectId === active.id).map((b) => ({
      status: b.status, check_in: b.checkIn ?? null, check_out: b.checkOut ?? null, guests: b.guests ?? 1, amount: b.amount ?? 0,
    })) : null;
    const scoped = mine ? {
      completed: mine.filter((b) => isFinished(b)).length,
      ongoing: mine.filter((b) => isOngoing(b)).length,
      guests_served: sumGuests(mine.filter((b) => isFinished(b))),
      upcoming_guests: sumGuests(mine.filter((b) => isUpcoming(b))),
      ongoing_guests: sumGuests(mine.filter((b) => isOngoing(b))),
      value: mine.filter((b) => b.status === 'confirmed').reduce((a, b) => a + b.amount, 0),
    } : null;
    const value = `₹${(scoped ? scoped.value : revenue).toLocaleString('en-IN')}`;
    const s = scoped ?? remoteStats;
    const done = String(s?.completed ?? confirmed.length);
    const guests = String(s?.guests_served ?? coveredGuests);
    const ongoing = String(s?.ongoing ?? 0);
    type Tile = readonly [string, string, typeof CalendarBlank];
    if (kind === 'guide') return [
      ['Covered trips', done, CheckCircle],
      ['Covered guests', guests, UsersThree],
      ['Upcoming guests', String(s?.upcoming_guests ?? upcoming.length), CalendarBlank],
      ['Ongoing guests', String(s?.ongoing_guests ?? 0), UsersThree],
      ['Amount earned', value, CurrencyInr],
    ] as Tile[];
    if (kind === 'driver') return [
      ['Completed rides', done, CheckCircle],
      ['Ongoing', ongoing, CalendarBlank],
      ['Passengers covered', guests, UsersThree],
      ['Km covered', scoped ? '–' : `${(remoteStats?.km_covered ?? 0).toLocaleString('en-IN')} km`, Car],
      ['Locations covered', scoped ? '–' : String(remoteStats?.locations_covered?.length ?? 0), MapPin],
      ['Booking value', value, CurrencyInr],
    ] as Tile[];
    return [
      ['Bookings', done, CheckCircle],
      ['Ongoing', ongoing, CalendarBlank],
      ['Guests served', guests, UsersThree],
      ['Booking value', value, CurrencyInr],
    ] as Tile[];
  }, [active, bookings, confirmed.length, coveredGuests, kind, revenue, upcoming.length, remoteStats]);
  const places = remoteStats?.locations_covered ?? [];
  const shownRequests = active ? pendingRequests.filter((b) => b.subjectId === active.id) : pendingRequests;
  const role = provider.role;

  return (
    <Screen>
      <Body contentContainerStyle={styles.body}>
        <View style={styles.heading}>
          <View style={{ flex: 1 }}>
            <Txt size={12} color={colors.textMuted}>{roleName}</Txt>
            <Txt font="displayBlack" size={25} style={styles.title}>{title}</Txt>
          </View>
          <View style={[styles.live, { backgroundColor: palette.tint }]}>
            <View style={[styles.dot, { backgroundColor: palette.accent }]} />
            <Txt font="bodyBold" size={11} color={palette.icon}>{provider.approvalPending ? 'Pending review' : 'Live'}</Txt>
          </View>
        </View>

        <ApprovalNotice />

        <View style={[styles.summary, { backgroundColor: palette.tint }]}>
          <View style={{ flex: 1 }}>
            <Txt font="displayBold" size={16} color={colors.ink}>{active ? active.title : kind === 'guide' ? 'Your guiding at a glance' : kind === 'driver' ? 'Your driving at a glance' : 'Your business at a glance'}</Txt>
            <Txt size={12} color={colors.textBody} style={{ marginTop: 3 }}>Live figures from your bookings.</Txt>
          </View>
          <View style={[styles.points, { backgroundColor: palette.accent }]} testID="dashboard-points">
            <Txt font="bodyBold" size={9.5} color="rgba(255,255,255,0.8)">AANGAN POINTS</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Star size={15} color={"#FFFFFF"} weight="fill" />
              <Txt font="displayBlack" size={18} color={"#FFFFFF"}>{points}</Txt>
            </View>
          </View>
        </View>

        <PointsRules rows={hostPointsRows(remoteStats?.points_rules, remoteStats?.points_breakdown)} color={colors.ink} testID="host-points-rules" />

        <ListingFilterChips listings={listings} value={activeId} onChange={setActiveId} allLabel="All listings" testID="host-listing-filter" />

        <View style={styles.grid} testID="host-figures">
          {stats.map(([label, value, Icon]) => (
            <Card key={label} style={styles.metric}>
              <View style={[styles.metricIcon, { backgroundColor: palette.tint }]}><Icon size={17} color={palette.icon} weight="bold" /></View>
              <Txt font="displayBlack" size={18} color={colors.ink} numberOfLines={1}>{value}</Txt>
              <Txt size={10.5} color={colors.textMuted} style={styles.metricLabel}>{label}</Txt>
            </Card>
          ))}
        </View>
        {kind === 'driver' && !active && places.length ? (
          <Txt size={11.5} color={colors.textMuted} testID="host-places">Places: {places.join(', ')}</Txt>
        ) : null}
        {kind === 'driver' && remoteStats?.unknown_route_trips ? (
          <Txt size={11} color={colors.textFaint}>{remoteStats.unknown_route_trips} trip{remoteStats.unknown_route_trips === 1 ? '' : 's'} had no route, so their km are not counted.</Txt>
        ) : null}

        {(kind === 'guide' || kind === 'driver') && shownRequests.length ? (
          <>
            <Txt font="bodyBold" size={14} style={styles.section}>Requests needing your response</Txt>
            {shownRequests.map((booking) => <RequestCard key={booking.id} booking={booking} />)}
          </>
        ) : null}

        {/* The membership card: the host's yearly plan, with reviews. Renewal lives on Profile. */}
        <Touch accessibilityRole="button" accessibilityLabel="Membership card" onPress={() => router.push('/profile' as never)}
          style={[styles.action, { borderColor: palette.soft }]} testID="dashboard-membership">
          <View style={{ flex: 1 }}>
            <Txt font="bodyBold" size={10.5} color={colors.textMuted}>MEMBERSHIP CARD</Txt>
            <Txt font="bodyBold" size={14} style={{ marginTop: 2 }}>{planLine(provider.planExpiresAt, provider.approvalPending)}</Txt>
            <Txt size={11.5} color={colors.textMuted} style={{ marginTop: 2 }}>{reviewLabel(remoteStats)}</Txt>
          </View>
          <CaretRight size={20} color={palette.icon} weight="bold" />
        </Touch>

        <HostPageCard path={me?.page_path} live={!provider.approvalPending && !!provider.planActive} />
        <HostReviewsCard stats={remoteStats} />
        {role === 'cafe' || role === 'shop' || role === 'homestay' ? <DeliveryRequestsPanel /> : null}

        <BusinessProfileCard />

        <Touch accessibilityRole="button" accessibilityLabel="View bookings" onPress={() => router.push('/provider/bookings' as never)} style={[styles.action, { borderColor: palette.soft }]}>
          <View><Txt font="bodyBold" size={14}>View bookings</Txt><Txt size={11.5} color={colors.textMuted}>Manage requests and confirmed guests</Txt></View>
          <CaretRight size={20} color={palette.icon} weight="bold" />
        </Touch>
        <Touch accessibilityRole="button" accessibilityLabel="Manage listings" onPress={() => router.push('/provider/listings' as never)} style={[styles.action, { borderColor: palette.soft }]}>
          <View><Txt font="bodyBold" size={14}>Manage listings</Txt><Txt size={11.5} color={colors.textMuted}>Keep your details and availability up to date</Txt></View>
          <CaretRight size={20} color={palette.icon} weight="bold" />
        </Touch>

        <HostFeedbackCard />
      </Body>
    </Screen>
  );
}

function reviewLabel(stats: ProviderStatsDTO | null) {
  return stats && stats.review_count > 0
    ? `★ ${stats.average_rating.toFixed(1)} · ${stats.review_count} review${stats.review_count === 1 ? '' : 's'}`
    : 'No reviews yet';
}

/** "Live until 3 Nov 2027", or "Plan paid until …" while the team is still reviewing. */
function planLine(expiresAt: string | null | undefined, pending?: boolean) {
  if (!expiresAt) return 'Host plan';
  const date = new Date(expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  return pending ? `Plan paid until ${date}` : `Live until ${date}`;
}

const styles = StyleSheet.create({
  body: { gap: 12, paddingTop: 14 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { letterSpacing: -0.6, marginTop: 1 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.chip },
  dot: { width: 7, height: 7, borderRadius: 4 },
  summary: { borderRadius: radius.cardXs, padding: 15, marginTop: 2, flexDirection: 'row', alignItems: 'center', gap: 12 },
  points: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  metric: { width: '48.5%', padding: 12, minHeight: 112 },
  metricIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  metricLabel: { marginTop: 3, lineHeight: 14 },
  section: { marginTop: 8 },
  action: { backgroundColor: colors.surface, borderWidth: 1, borderRadius: radius.cardXs, padding: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
