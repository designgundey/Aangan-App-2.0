import { Redirect } from 'expo-router';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ApprovalNotice, Body, BusinessProfileCard, Card, RequestCard, Screen, Slab, Touch, Txt } from '@/components';
import { hostWeek, weekLabel } from '@/lib/hostCalendar';
import { useI18n } from '@/i18n';
import { providerStats, type ProviderStatsDTO } from '@/api/endpoints';
import { useStore } from '@/state/store';
import { colors, gutter, radius } from '@/theme';

/**
 * P4 / P5 / P6 · PROVIDER DASHBOARD.
 * One route, three layouts — the design gives homestay, driver and shop
 * operators different hero stats and body content.
 */
export default function ProviderDashboard() {
  const { state, syncProviderInbox, usingApi } = useStore();
  const provider = state.provider;

  // Mirror the web dashboard: refresh the booking inbox when this screen opens
  // so its summary does not display a previous session's values.
  useEffect(() => {
    if (usingApi && state.signedIn) void syncProviderInbox().catch(() => {});
  }, [usingApi, state.signedIn, syncProviderInbox]);

  // Saved state is read asynchronously. Redirecting before it lands sent a registered host to
  // "What do you run?" on every cold start, because the provider is still empty on first render.
  if (!state.hydrated) return null;
  if (!provider?.planActive) return <Redirect href="/provider/join" />;

  // A guide takes requests like a driver does, so it gets the same dashboard.
  if (provider.role === 'driver' || provider.role === 'guide') return <DriverDashboard />;
  if (provider.role === 'cafe' || provider.role === 'shop') return <ShopDashboard />;
  return <HomestayDashboard />;
}

/* ── Homestay (P4) ───────────────────────────────────────────────────────── */

function HomestayDashboard() {
  const { t } = useI18n();
  const { state, pendingRequests } = useStore();
  const stats = state.providerStats;
  const firstName = state.provider?.businessName.split(/['’ ]/)[0] ?? '';
  const week = useMemo(() => hostWeek(state.providerRequests), [state.providerRequests]);

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Txt size={12} color={colors.textMuted}>
              {t('namaste')} {firstName} 🙏
            </Txt>
            <Txt font="displayBlack" size={22} style={{ letterSpacing: -0.5 }}>
              {t('yourHomestayToday')}
            </Txt>
          </View>
          <View style={styles.liveChip}>
            <View style={[styles.liveDot, state.provider?.approvalPending && styles.pendingDot]} />
            <Txt font="bodyBold" size={11} color={colors.green}>
              {state.provider?.approvalPending ? t('approvalPendingBadge') : t('live')}
            </Txt>
          </View>
        </View>

        <ApprovalNotice />
        <BusinessProfileCard />


        <View style={styles.statRow}>
          <DarkStat value={String(pendingRequests.length)} label={t('newRequests')} />
          <LightStat value={String(stats.confirmed)} label={t('statusConfirmed')} />
          <LightStat value={`₹${stats.revenue.toLocaleString('en-IN')}`} label={t('youEarn')} />
        </View>
      </View>

      <Slab style={styles.sectionLabel} letterSpacing={0.88}>
        {t('needsAction')}
      </Slab>

      <Body bottomPad={24} contentContainerStyle={{ gap: 11 }}>
        {pendingRequests.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Txt size={13} color={colors.textMuted} center>
              {t('noRequests')}
            </Txt>
          </Card>
        ) : (
          pendingRequests.map((b) => <RequestCard key={b.id} booking={b} />)
        )}

        <Card style={styles.calendarCard}>
          <View style={styles.rowBetween}>
            <Txt font="bodySemi" size={12} color={colors.textMuted}>
              {weekLabel(week)}
            </Txt>
            <Txt font="bodyBold" size={11} color={colors.green}>
              {t('openCalendar')}
            </Txt>
          </View>
          <View style={styles.calendarRow}>
            {week.map((d) => {
              const tone =
                d.state === 'booked'
                  ? { bg: colors.green, fg: colors.surface }
                  : d.state === 'hold'
                    ? { bg: colors.orangeSoft, fg: colors.orangeInk }
                    : { bg: colors.greenTint, fg: colors.green };
              return (
                <View key={d.iso} style={[styles.calendarCell, { backgroundColor: tone.bg }]}>
                  <Txt font="bodySemi" size={10} color={tone.fg}>
                    {d.day}
                  </Txt>
                </View>
              );
            })}
          </View>
        </Card>

      </Body>
    </Screen>
  );
}

/* ── Driver (P5) ─────────────────────────────────────────────────────────── */

/**
 * A driver's day, from their real bookings. The seat count, fares and "TRIP 1 · 11:30 AM · NJP →
 * DARJEELING" that used to be here were literals: the backend has no trips or seats, only
 * bookings, so this lists those — what needs a yes, and what is already agreed.
 */
function DriverDashboard() {
  const { t } = useI18n();
  const { state, pendingRequests } = useStore();
  const stats = state.providerStats;
  const firstName = state.provider?.businessName.split(' ')[0] ?? '';
  const agreed = state.providerRequests
    .filter((b) => b.status === 'accepted' || b.status === 'confirmed')
    .sort((a, b) => b.createdAt - a.createdAt);

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Txt size={12} color={colors.textMuted}>
              {t('morning')} {firstName} {state.provider?.role === 'guide' ? '🧭' : '🚕'}
            </Txt>
            <Txt font="displayBlack" size={22} style={{ letterSpacing: -0.5 }}>
              {t('todaysTrips')}
            </Txt>
          </View>
          <View style={styles.liveChip}>
            <View style={[styles.liveDot, state.provider?.approvalPending && styles.pendingDot]} />
            <Txt font="bodyBold" size={11} color={colors.green}>
              {state.provider?.approvalPending ? t('approvalPendingBadge') : t('live')}
            </Txt>
          </View>
        </View>

        <ApprovalNotice />
        <BusinessProfileCard />


        <View style={styles.statRow}>
          <DarkStat value={String(pendingRequests.length)} label={t('newRequests')} />
          <LightStat value={String(stats.confirmed)} label={t('statusConfirmed')} />
          <LightStat value={`₹${stats.revenue.toLocaleString('en-IN')}`} label={t('youEarn')} />
        </View>
      </View>

      <Slab style={styles.sectionLabel} letterSpacing={0.88}>
        {t('needsAction')}
      </Slab>

      <Body bottomPad={24} contentContainerStyle={{ gap: 11 }}>
        {pendingRequests.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Txt size={13} color={colors.textMuted} center>
              {t('noRequests')}
            </Txt>
          </Card>
        ) : (
          pendingRequests.map((b) => <RequestCard key={b.id} booking={b} />)
        )}

        {agreed.map((b) => (
          <Card key={b.id} style={styles.reservedCard}>
            <View style={{ flex: 1 }}>
              <Txt font="bodyBold" size={13.5}>
                {t('reserved')} · {b.guestName ?? b.providerName}
              </Txt>
              <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
                {b.guests ?? 1} pax · {b.title}
                {b.status === 'confirmed' ? ' · confirmed ✓' : ''}
              </Txt>
            </View>
          </Card>
        ))}

        <View style={styles.tipNote}>
          <Txt size={12} color={colors.green}>
            <Txt font="bodyBold" size={12} color={colors.green}>
              {t('tip')}
            </Txt>{' '}
            {state.provider?.role === 'guide' ? t('guideTipBody') : t('driverTipBody')}
          </Txt>
        </View>
      </Body>
    </Screen>
  );
}

/* ── Café / shop (P6) ────────────────────────────────────────────────────── */

/**
 * A café or shop is found and contacted, never booked, so there is no request queue here. What the
 * server can honestly say about one is how many listings it has and how guests have rated them —
 * the pass-scan chart, view count and "live pass deal" that used to sit here had no source.
 */
function ShopDashboard() {
  const { t } = useI18n();
  const router = useRouter();
  const { state } = useStore();
  const [stats, setStats] = useState<ProviderStatsDTO | null>(null);

  useEffect(() => {
    if (!state.signedIn) return;
    const controller = new AbortController();
    providerStats(controller.signal)
      .then(setStats)
      .catch(() => {});
    return () => controller.abort();
  }, [state.signedIn]);

  const rating = stats && stats.review_count > 0 ? `★ ${stats.average_rating.toFixed(1)}` : '—';

  return (
    <Screen>
      <View style={styles.header}>
        <Txt size={12} color={colors.textMuted}>
          {state.provider?.businessName}
        </Txt>
        <Txt font="displayBlack" size={22} style={{ letterSpacing: -0.5 }}>
          {state.provider?.role === 'cafe' ? t('cafePerformance') : t('shopPerformance')}
        </Txt>

        <ApprovalNotice />
        <BusinessProfileCard />


        <View style={styles.statRow}>
          <DarkStat value={rating} label={`${stats?.review_count ?? 0} ${t('reviews')}`} />
          <LightStat value={String(stats?.listings ?? 0)} label={t('myListings')} />
        </View>
      </View>

      <Body bottomPad={24} contentContainerStyle={{ gap: 11, paddingTop: 14 }}>
        <Card style={styles.emptyCard}>
          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('myListings')}
            onPress={() => router.push('/provider/listings' as never)}
          >
            <Txt font="bodyBold" size={13.5} color={colors.green} center>
              {t('myListings')} ›
            </Txt>
          </Touch>
        </Card>

        <PlanRenewalNote />
      </Body>
    </Screen>
  );
}

/**
 * When the host's plan year ends, from the provider row. It used to be a hardcoded "renews
 * 12 May" with a referral offer nothing paid out. Hidden when there is no plan year to show.
 */
function PlanRenewalNote() {
  const { t } = useI18n();
  const { state } = useStore();
  const provider = state.provider;
  if (!provider?.planExpiresAt || provider.planLive !== false) return null;
  return (
    <View style={styles.renewalNote}>
      <Txt size={12} color={colors.orangeInk}>
        <Txt font="bodyBold" size={12} color={colors.orangeInk}>
          {t('renewal')}
        </Txt>{' '}
        {t('renewalLapsedBody')}
      </Txt>
    </View>
  );
}

function DarkStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.darkStat}>
      <Txt font="displayBlack" size={19} color={colors.lime}>
        {value}
      </Txt>
      <Txt size={10.5} color={colors.textOnDarkMuted}>
        {label}
      </Txt>
    </View>
  );
}

function LightStat({ value, label }: { value: string; label: string }) {
  return (
    <Card style={styles.lightStat}>
      <Txt font="displayBlack" size={19} color={colors.green}>
        {value}
      </Txt>
      <Txt size={10.5} color={colors.textMuted}>
        {label}
      </Txt>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: gutter, paddingTop: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  liveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.greenTint,
    borderRadius: radius.chip,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green },
  pendingDot: { backgroundColor: colors.gold },
  toggleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.ink,
    borderRadius: radius.chip,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  toggleTrack: {
    width: 32,
    height: 18,
    borderRadius: 10,
    backgroundColor: colors.lime,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 2,
  },
  toggleKnob: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.ink },
  statRow: { flexDirection: 'row', gap: 9, marginTop: 13 },
  darkStat: { flex: 1, backgroundColor: colors.ink, borderRadius: radius.cardXs, padding: 12 },
  lightStat: { flex: 1, padding: 12, borderRadius: radius.cardXs },
  sectionLabel: { paddingHorizontal: gutter, paddingTop: 16, paddingBottom: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  emptyCard: { paddingHorizontal: 16, paddingVertical: 22 },
  calendarCard: { paddingHorizontal: 15, paddingVertical: 12 },
  calendarRow: { flexDirection: 'row', gap: 5, marginTop: 9 },
  calendarCell: {
    flex: 1,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatCard: { paddingHorizontal: 15, paddingVertical: 13 },
  seatTrack: {
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 5,
    marginTop: 9,
    overflow: 'hidden',
  },
  seatFill: { height: 8, backgroundColor: colors.green, borderRadius: 5 },
  reservedCard: {
    paddingHorizontal: 15,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tipNote: {
    backgroundColor: colors.greenTint,
    borderRadius: radius.cardXs,
    paddingHorizontal: 15,
    paddingVertical: 11,
  },
  dealCard: {
    backgroundColor: colors.green,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  activeBadge: {
    backgroundColor: colors.lime,
    borderRadius: radius.chip,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  ghostBtn: {
    borderWidth: 1,
    borderColor: colors.onDarkLine,
    borderRadius: radius.chip,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  chartCard: { paddingHorizontal: 15, paddingVertical: 13 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 56, marginTop: 10 },
  bar: { flex: 1, borderRadius: 5 },
  chartLabels: { flexDirection: 'row', marginTop: 5 },
  renewalNote: {
    backgroundColor: colors.orangeSoft,
    borderRadius: radius.cardXs,
    paddingHorizontal: 15,
    paddingVertical: 11,
  },
});
