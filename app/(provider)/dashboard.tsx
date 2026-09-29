import { Redirect } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Body, Card, RequestCard, Screen, Slab, Txt } from '@/components';
import { HOST_CALENDAR, SHOP_SCANS, SHOP_SCAN_DAYS } from '@/data/content';
import { formatPassExpiry } from '@/api/support';
import { useI18n } from '@/i18n';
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

  if (!provider?.planActive) return <Redirect href="/provider/join" />;

  if (provider.role === 'driver') return <DriverDashboard />;
  if (provider.role === 'cafe' || provider.role === 'shop') return <ShopDashboard />;
  return <HomestayDashboard />;
}

/* ── Homestay (P4) ───────────────────────────────────────────────────────── */

function HomestayDashboard() {
  const { t } = useI18n();
  const { state, pendingRequests } = useStore();
  const stats = state.providerStats;
  const firstName = state.provider?.businessName.split(/['’ ]/)[0] ?? 'Norbu';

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
            <View style={styles.liveDot} />
            <Txt font="bodyBold" size={11} color={colors.green}>
              {t('live')}
            </Txt>
          </View>
        </View>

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
              APRIL
            </Txt>
            <Txt font="bodyBold" size={11} color={colors.green}>
              {t('openCalendar')}
            </Txt>
          </View>
          <View style={styles.calendarRow}>
            {HOST_CALENDAR.map((d) => {
              const tone =
                d.state === 'booked'
                  ? { bg: colors.green, fg: colors.surface }
                  : d.state === 'hold'
                    ? { bg: colors.orangeSoft, fg: colors.orangeInk }
                    : { bg: colors.greenTint, fg: colors.green };
              return (
                <View key={d.day} style={[styles.calendarCell, { backgroundColor: tone.bg }]}>
                  <Txt font="bodySemi" size={10} color={tone.fg}>
                    {d.day}
                  </Txt>
                </View>
              );
            })}
          </View>
        </Card>

        <View style={styles.reviewNote}>
          <Txt size={16}>⭐</Txt>
          <Txt size={12} color={colors.green} style={{ flex: 1 }}>
            <Txt font="bodyBold" size={12} color={colors.green}>
              ★ 4.9
            </Txt>{' '}
            · &ldquo;Pema&rsquo;s momos were the trip highlight&rdquo; — Riya, last week
          </Txt>
        </View>
      </Body>
    </Screen>
  );
}

/* ── Driver (P5) ─────────────────────────────────────────────────────────── */

function DriverDashboard() {
  const { t } = useI18n();
  const { state, pendingRequests } = useStore();
  const stats = state.providerStats;
  const firstName = state.provider?.businessName.split(' ')[0] ?? 'Suraj';
  const seatsFilled = 7;
  const seatsTotal = 10;

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Txt size={12} color={colors.textMuted}>
              {t('morning')} {firstName} 🚕
            </Txt>
            <Txt font="displayBlack" size={22} style={{ letterSpacing: -0.5 }}>
              {t('todaysTrips')}
            </Txt>
          </View>
          <View style={styles.toggleChip}>
            <Txt font="bodyBold" size={11} color={colors.lime}>
              {t('accepting')}
            </Txt>
            <View style={styles.toggleTrack}>
              <View style={styles.toggleKnob} />
            </View>
          </View>
        </View>

        <View style={styles.statRow}>
          <DarkStat value={`₹${stats.revenue.toLocaleString('en-IN')}`} label={t('youEarn')} />
          <LightStat value={String(stats.total)} label={t('tripsToday')} />
          <LightStat value={String(stats.confirmed)} label={t('statusConfirmed')} />
        </View>
      </View>

      <Slab style={styles.sectionLabel} letterSpacing={0.88}>
        TRIP 1 · 11:30 AM · NJP → DARJEELING
      </Slab>

      <Body bottomPad={24} contentContainerStyle={{ gap: 11 }}>
        <Card style={styles.seatCard}>
          <View style={styles.rowBetween}>
            <Txt font="bodyBold" size={13.5}>
              {t('seatsFilled')} · {seatsFilled} of {seatsTotal}
            </Txt>
            <Txt font="displayBold" size={14} color={colors.green}>
              ₹2,100
            </Txt>
          </View>
          <View style={styles.seatTrack}>
            <View style={[styles.seatFill, { width: `${(seatsFilled / seatsTotal) * 100}%` }]} />
          </View>
          <View style={[styles.rowBetween, { marginTop: 8 }]}>
            <Txt size={11} color={colors.textFaint} style={{ flex: 1 }} numberOfLines={1}>
              Aanya +1 · Kabir · Riya +2 · Tenzin
            </Txt>
            <Txt font="bodyBold" size={11} color={colors.orange}>
              {seatsTotal - seatsFilled} {t('seatsOpen')}
            </Txt>
          </View>
        </Card>

        {pendingRequests.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Txt size={13} color={colors.textMuted} center>
              {t('noRequests')}
            </Txt>
          </Card>
        ) : (
          pendingRequests.map((b) => <RequestCard key={b.id} booking={b} />)
        )}

        <Slab style={{ paddingVertical: 2 }} letterSpacing={0.88}>
          TRIP 2 · 4:00 PM · TIGER HILL SUNSET TOUR
        </Slab>
        <Card style={styles.reservedCard}>
          <View style={{ flex: 1 }}>
            <Txt font="bodyBold" size={13.5}>
              {t('reserved')} · Sharma family
            </Txt>
            <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
              4 pax · hotel pickup · confirmed ✓
            </Txt>
          </View>
          <Txt font="displayBold" size={14} color={colors.green}>
            ₹1,500
          </Txt>
        </Card>

        <View style={styles.tipNote}>
          <Txt size={12} color={colors.green}>
            <Txt font="bodyBold" size={12} color={colors.green}>
              {t('tip')}
            </Txt>{' '}
            {t('driverTipBody')}
          </Txt>
        </View>
      </Body>
    </Screen>
  );
}

/* ── Café / shop (P6) ────────────────────────────────────────────────────── */

function ShopDashboard() {
  const { t } = useI18n();
  const { state } = useStore();

  return (
    <Screen>
      <View style={styles.header}>
        <Txt size={12} color={colors.textMuted}>
          {state.provider?.businessName}
        </Txt>
        <Txt font="displayBlack" size={22} style={{ letterSpacing: -0.5 }}>
          {t('shopPerformance')}
        </Txt>

        <View style={styles.statRow}>
          <DarkStat value="34" label={t('passScans')} />
          <LightStat value="1.2k" label={t('profileViews')} />
          <LightStat value="★ 4.7" label={`96 ${t('reviews')}`} />
        </View>
      </View>

      <Body bottomPad={24} contentContainerStyle={{ gap: 11, paddingTop: 14 }}>
        <View style={styles.dealCard}>
          <View style={styles.rowBetween}>
            <Slab size={10} color={colors.sage} letterSpacing={1}>
              {t('livePassDeal')}
            </Slab>
            <View style={styles.activeBadge}>
              <Txt font="bodyBold" size={10} color={colors.limeInk}>
                {t('active')}
              </Txt>
            </View>
          </View>
          <Txt font="displayBold" size={16} color={colors.cream} style={{ marginTop: 6 }}>
            10% off first-flush pourovers
          </Txt>
          <View style={[styles.rowBetween, { marginTop: 9 }]}>
            <Txt size={11.5} color={colors.textOnDarkMuted} style={{ flex: 1 }}>
              Redeemed 34× · brings ~₹4.1k/week
            </Txt>
            <View style={styles.ghostBtn}>
              <Txt font="bodyBold" size={11.5} color={colors.cream}>
                {t('editDeal')}
              </Txt>
            </View>
          </View>
        </View>

        <Card style={styles.chartCard}>
          <View style={styles.rowBetween}>
            <Txt font="bodySemi" size={12} color={colors.textMuted}>
              {t('scansLast7')}
            </Txt>
            <Txt font="bodyBold" size={11} color={colors.green}>
              {t('report')}
            </Txt>
          </View>
          <View style={styles.chart}>
            {SHOP_SCANS.map((v, i) => (
              <View
                key={i}
                style={[
                  styles.bar,
                  {
                    height: `${v}%`,
                    backgroundColor:
                      v >= 85 ? colors.green : v >= 60 ? colors.sage : colors.sageSoft,
                  },
                ]}
              />
            ))}
          </View>
          <View style={styles.chartLabels}>
            {SHOP_SCAN_DAYS.map((d) => (
              <Txt key={d} size={9.5} color={colors.textFaint} style={{ flex: 1 }} center>
                {d}
              </Txt>
            ))}
          </View>
        </Card>

        <Card style={styles.quoteCard}>
          <View style={styles.quoteIcon}>
            <Txt size={15}>⭐</Txt>
          </View>
          <Txt size={12} color={colors.textBody} style={{ flex: 1 }}>
            &ldquo;Best coffee view in Darjeeling, and the pass discount worked instantly.&rdquo; —{' '}
            <Txt font="bodyBold" size={12} color={colors.textBody}>
              Kabir, Tuesday
            </Txt>
          </Txt>
        </Card>

        <PlanRenewalNote />
      </Body>
    </Screen>
  );
}

/* ── Stat tiles ──────────────────────────────────────────────────────────── */

/**
 * When the host's plan year ends, from the provider row. It used to be a hardcoded "renews
 * 12 May" with a referral offer nothing paid out. Hidden when there is no plan year to show.
 */
function PlanRenewalNote() {
  const { t } = useI18n();
  const { state } = useStore();
  const provider = state.provider;
  if (!provider?.planExpiresAt) return null;
  const date = formatPassExpiry(provider.planExpiresAt);
  const lapsed = provider.planLive === false;
  return (
    <View style={styles.renewalNote}>
      <Txt size={12} color={colors.orangeInk}>
        <Txt font="bodyBold" size={12} color={colors.orangeInk}>
          {t('renewal')}
        </Txt>{' '}
        {lapsed ? t('renewalLapsedBody') : t('renewalBody', { date: date ?? '' })}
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
  reviewNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.greenTint,
    borderRadius: radius.cardXs,
    paddingHorizontal: 15,
    paddingVertical: 11,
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
  quoteCard: {
    paddingHorizontal: 15,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  quoteIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.greenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  renewalNote: {
    backgroundColor: colors.orangeSoft,
    borderRadius: radius.cardXs,
    paddingHorizontal: 15,
    paddingVertical: 11,
  },
});
