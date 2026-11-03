import { Redirect, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CalendarBlank, CaretRight, CurrencyInr, Star, UsersThree } from 'phosphor-react-native';

import { providerStats, type ProviderStatsDTO } from '@/api/endpoints';
import { ApprovalNotice, Body, BusinessProfileCard, HostFeedbackCard, Card, RequestCard, Screen, Touch, Txt } from '@/components';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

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
  const palette = PALETTES[kind];
  const provider = state.provider!;

  useEffect(() => {
    if (!state.signedIn) return;
    const controller = new AbortController();
    providerStats(controller.signal).then(setRemoteStats).catch(() => {});
    return () => controller.abort();
  }, [state.signedIn]);

  const bookings = state.providerRequests;
  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  const accepted = bookings.filter((b) => b.status === 'accepted');
  const coveredGuests = confirmed.reduce((total, booking) => total + (booking.guests ?? 1), 0);
  const revenue = state.providerStats.revenue;
  // The website's rule (ProviderDashboard.tsx): 10 aangan points per confirmed booking.
  const points = String(confirmed.length * 10);
  const title = kind === 'guide' ? 'Guide dashboard' : kind === 'driver' ? 'Driver dashboard' : 'Business dashboard';
  const roleName =
    provider.role === 'cafe' ? 'Café / restaurant' : provider.role === 'shop' ? 'Shop' : provider.role === 'guide' ? 'Guide' : provider.role === 'driver' ? 'Driver' : 'Homestay';

  const stats = useMemo(() => {
    if (kind === 'guide') return [
      ['Covered trips', String(confirmed.length), CalendarBlank],
      ['Covered guests', String(coveredGuests), UsersThree],
      ['Upcoming guests', String(accepted.length), CalendarBlank],
      // Bookings do not currently have an "in progress" state. Showing a dash is
      // more honest than presenting every accepted booking as already underway.
      ['Ongoing guests', '—', UsersThree],
      ['Aangan points', points, Star],
      ['Aangan membership', state.hasPass ? 'Active' : 'Inactive', Star],
      ['Amount earned', `₹${revenue.toLocaleString('en-IN')}`, CurrencyInr],
      ['Ratings & reviews', reviewLabel(remoteStats), Star],
    ] as const;
    if (kind === 'driver') return [
      ['Bookings', String(bookings.length), CalendarBlank],
      ['Ongoing', '—', UsersThree],
      ['Km covered', '—', CalendarBlank],
      ['Passengers covered', String(coveredGuests), UsersThree],
      ['Locations covered', '—', CalendarBlank],
      ['Total booking amount', `₹${revenue.toLocaleString('en-IN')}`, CurrencyInr],
      ['Feedback', reviewLabel(remoteStats), Star],
      ['Aangan membership', state.hasPass ? 'Active' : 'Inactive', Star],
      ['Aangan points', points, Star],
      ['Ratings & reviews', reviewLabel(remoteStats), Star],
    ] as const;
    return [
      ['Bookings', String(bookings.length), CalendarBlank],
      ['Ongoing', '—', UsersThree],
      ['Guests served', String(coveredGuests), UsersThree],
      ['Total booking amount', `₹${revenue.toLocaleString('en-IN')}`, CurrencyInr],
      ['Aangan membership', state.hasPass ? 'Active' : 'Inactive', Star],
      ['Feedback', reviewLabel(remoteStats), Star],
      ['Aangan points', points, Star],
      ['Ratings & reviews', reviewLabel(remoteStats), Star],
    ] as const;
  }, [accepted.length, bookings.length, confirmed.length, coveredGuests, kind, points, remoteStats, revenue, state.hasPass]);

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
        <BusinessProfileCard />

        <View style={[styles.summary, { backgroundColor: palette.soft }]}>
          <Txt font="displayBold" size={16} color={colors.ink}>{kind === 'guide' ? 'Your guiding at a glance' : kind === 'driver' ? 'Your driving at a glance' : 'Your business at a glance'}</Txt>
          <Txt size={12} color={colors.textBody} style={{ marginTop: 3 }}>Live figures from your bookings and reviews.</Txt>
        </View>

        <View style={styles.grid}>
          {stats.map(([label, value, Icon]) => (
            <Card key={label} style={styles.metric}>
              <View style={[styles.metricIcon, { backgroundColor: palette.tint }]}><Icon size={17} color={palette.icon} weight="bold" /></View>
              <Txt font="displayBlack" size={18} color={colors.ink} numberOfLines={1}>{value}</Txt>
              <Txt size={10.5} color={colors.textMuted} style={styles.metricLabel}>{label}</Txt>
            </Card>
          ))}
        </View>

        {(kind === 'guide' || kind === 'driver') && (
          <>
            <Txt font="bodyBold" size={14} style={styles.section}>Requests needing your response</Txt>
            {pendingRequests.length ? pendingRequests.map((booking) => <RequestCard key={booking.id} booking={booking} />) : (
              <Card style={styles.empty}><Txt size={13} color={colors.textMuted} center>No new requests right now.</Txt></Card>
            )}
          </>
        )}

        <HostFeedbackCard />

        <Touch accessibilityRole="button" accessibilityLabel="View bookings" onPress={() => router.push('/provider/bookings' as never)} style={[styles.action, { borderColor: palette.soft }]}>
          <View><Txt font="bodyBold" size={14}>View bookings</Txt><Txt size={11.5} color={colors.textMuted}>Manage requests and confirmed guests</Txt></View>
          <CaretRight size={20} color={palette.icon} weight="bold" />
        </Touch>
        <Touch accessibilityRole="button" accessibilityLabel="Manage listings" onPress={() => router.push('/provider/listings' as never)} style={[styles.action, { borderColor: palette.soft }]}>
          <View><Txt font="bodyBold" size={14}>Manage listings</Txt><Txt size={11.5} color={colors.textMuted}>Keep your details and availability up to date</Txt></View>
          <CaretRight size={20} color={palette.icon} weight="bold" />
        </Touch>
        <Touch accessibilityRole="button" accessibilityLabel="View Aangan membership card" onPress={() => router.push('/pass' as never)} style={[styles.action, { borderColor: palette.soft }]}>
          <View><Txt font="bodyBold" size={14}>Aangan membership card</Txt><Txt size={11.5} color={colors.textMuted}>View your live membership status and card</Txt></View>
          <CaretRight size={20} color={palette.icon} weight="bold" />
        </Touch>
      </Body>
    </Screen>
  );
}

function reviewLabel(stats: ProviderStatsDTO | null) {
  return stats && stats.review_count > 0 ? `★ ${stats.average_rating.toFixed(1)}` : 'New';
}

const styles = StyleSheet.create({
  body: { gap: 12, paddingTop: 14 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { letterSpacing: -0.6, marginTop: 1 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.chip },
  dot: { width: 7, height: 7, borderRadius: 4 },
  summary: { borderRadius: radius.cardXs, padding: 15, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  metric: { width: '48.5%', padding: 12, minHeight: 112 },
  metricIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  metricLabel: { marginTop: 3, lineHeight: 14 },
  section: { marginTop: 8 },
  empty: { paddingVertical: 20, paddingHorizontal: 14 },
  action: { backgroundColor: colors.surface, borderWidth: 1, borderRadius: radius.cardXs, padding: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
