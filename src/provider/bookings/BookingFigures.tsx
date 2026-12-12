import { Star } from 'phosphor-react-native/src/icons/Star';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, SecHead, useAg, useAgStyles, type Ag } from '@/ag';
import type { ProviderStatsDTO } from '@/api/endpoints';
import { PointsRules } from '@/components/PointsRules';
import { useI18n, type StringKey } from '@/i18n';
import { hostPointsRows } from '@/lib/pointsRules';
import { isFinished, isOngoing, isUpcoming, sumGuests } from '@/lib/tripMessages';
import type { Booking } from '@/state/store';

/**
 * Under the bookings, as on the website's Bookings screen: the board's per-type figures for this
 * listing or all of them, then the Aangan points card with "How points work". For every listing
 * the server's totals are used where it sends them (lib/hostStats.ts); for one listing its own
 * bookings are counted with the same rules (lib/tripMessages.ts). Km and places stay whole-business.
 */
export function BookingFigures({ bookings, oneListing, role, remote, revenue }: {
  bookings: Booking[];
  oneListing: boolean;
  role?: string;
  remote: ProviderStatsDTO | null;
  revenue: number;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const isDriver = role === 'driver';
  const isGuide = role === 'guide';

  const rows = bookings.map((b) => ({ status: b.status, check_in: b.checkIn ?? null, check_out: b.checkOut ?? null, guests: b.guests ?? 1 }));
  const finished = rows.filter((b) => isFinished(b));
  const server = oneListing ? null : remote;
  const done = server?.completed ?? finished.length;
  const ongoing = server?.ongoing ?? rows.filter((b) => isOngoing(b)).length;
  const served = server?.guests_served ?? sumGuests(finished);
  const upcomingGuests = server?.upcoming_guests ?? sumGuests(rows.filter((b) => isUpcoming(b)));
  const ongoingGuests = server?.ongoing_guests ?? sumGuests(rows.filter((b) => isOngoing(b)));
  const scopedValue = bookings.filter((b) => b.status === 'confirmed').reduce((a, b) => a + (b.amount || 0), 0);
  const value = `₹${(oneListing ? scopedValue : revenue).toLocaleString('en-IN')}`;

  const figs: [StringKey, string | number][] = [
    [isDriver ? 'agBkCompletedRides' : isGuide ? 'agBkCoveredTrips' : 'agBkCompletedStays', done],
    ...(isGuide
      ? ([['agBkCoveredGuests', served], ['agBkUpcomingGuests', upcomingGuests], ['agBkOngoingGuests', ongoingGuests]] as [StringKey, number][])
      : ([['agBkOngoing', ongoing], [isDriver ? 'agBkPassengers' : 'agBkGuestsServed', served]] as [StringKey, number][])),
    ...(isDriver
      ? ([
          ['agBkKm', oneListing ? '–' : (remote?.km_covered ?? 0).toLocaleString('en-IN')],
          ['agBkLocations', oneListing ? '–' : (remote?.locations_covered?.length ?? 0)],
        ] as [StringKey, string | number][])
      : []),
    [isGuide ? 'agBkConfirmedValue' : 'agBkConfirmedBookingValue', value],
  ];
  const places = remote?.locations_covered ?? [];

  return (
    <View style={styles.sec} testID="bookings-figures">
      <SecHead title={t(isDriver ? 'agBkDriverOps' : isGuide ? 'agBkGuideActivity' : 'agBkOverview')} />
      <View style={styles.figs}>
        {figs.map(([label, v]) => (
          <View key={label} style={styles.stat}>
            <AgText variant="price" numberOfLines={1} style={styles.statValue}>{String(v)}</AgText>
            <AgText variant="tileSub" style={styles.statLabel}>{t(label)}</AgText>
          </View>
        ))}
      </View>
      <View style={styles.pts} testID="host-points">
        <AgText variant="small" color={c.onR} style={{ opacity: 0.85 }}>{t('agBkPoints')}</AgText>
        <View style={styles.ptsRow}>
          <Star size={22} color={c.onR} weight="fill" />
          <AgText variant="price" color={c.onR} style={styles.ptsValue}>{(remote?.points ?? 0).toLocaleString('en-IN')}</AgText>
        </View>
        <PointsRules rows={hostPointsRows(remote?.points_rules, remote?.points_breakdown)} color={c.onR} testID="host-points-rules" />
      </View>
      {isDriver && !oneListing && places.length ? (
        <AgText variant="small" testID="host-locations">{t('agBkPlaces', { places: places.join(', ') })}</AgText>
      ) : null}
      {isDriver && !oneListing && (remote?.unknown_route_trips ?? 0) > 0 ? (
        <AgText variant="small" testID="host-unknown-route">
          {t(remote!.unknown_route_trips === 1 ? 'hdUnknownRouteOne' : 'hdUnknownRouteOther', { count: remote!.unknown_route_trips! })}
        </AgText>
      ) : null}
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  sec: { gap: 10, marginTop: 12 },
  figs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // .ag-host-stat: two to a row.
  stat: {
    flexBasis: '47%',
    flexGrow: 1,
    gap: 2,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: 14,
    backgroundColor: c.surface,
  },
  statValue: { lineHeight: 24 },
  statLabel: { fontFamily: 'NotoSans_500Medium', fontSize: 11, lineHeight: 14, letterSpacing: 0 },
  // .ag-account-pts: the accent card.
  pts: { gap: 4, padding: 14, borderRadius: 12, backgroundColor: c.r },
  ptsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ptsValue: { fontSize: 24, lineHeight: 32 },
});
