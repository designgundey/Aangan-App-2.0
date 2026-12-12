import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, View } from 'react-native';

import { AgText, Box, Button, Icon, PageHead, Press, useAg, useAgStyles, type Ag, type IconName } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { myBookings } from '@/api/endpoints';
import { fetchMyPlans, type TripPlan } from '@/api/plans';
import type { MyBookingDTO } from '@/api/types';
import { Body, MyDeliveries, Screen, ScreenHeader } from '@/components';
import { PlanCard } from '@/components/plans/PlanCard';
import { TripCard } from '@/components/trips/TripCard';
import { useI18n, type StringKey } from '@/i18n';
import { useAudience } from '@/lib/audience';
import { tileBuckets, type TripFilter } from '@/lib/myTrips';
import { useStore } from '@/state/store';

const TILES: { key: Exclude<TripFilter, 'all'>; icon: IconName; label: StringKey }[] = [
  { key: 'upcoming', icon: 't_trip', label: 'mtUpcoming' },
  { key: 'waiting', icon: 'bell', label: 'mtWaiting' },
  { key: 'completed', icon: 'check', label: 'mtCompleted' },
  { key: 'cancelled', icon: 'close', label: 'mtStCancelled' },
];
const EMPTY_FILTERED: Record<Exclude<TripFilter, 'all'>, StringKey> = {
  upcoming: 'mtEmptyUpcoming', waiting: 'mtNoneWaiting', completed: 'mtEmptyCompleted', cancelled: 'mtEmptyCancelled',
};

/**
 * My trip, as the website's (frontend/src/pages/MyTrips.tsx): four tiles that filter, a "Places
 * visited" line, one card per booking newest first, the trip plans you joined and planned, and
 * your home-delivery requests. On the business side a band points to your listings instead.
 */
export default function TripsScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const { state, syncBookings } = useStore();
  const business = useAudience().side === 'business';
  const live = isApiEnabled() && state.signedIn;
  const [bookings, setBookings] = useState<MyBookingDTO[]>([]);
  const [loading, setLoading] = useState(live);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<TripFilter>('all');
  const [plans, setPlans] = useState<{ joined: TripPlan[]; mine: TripPlan[] }>({ joined: [], mine: [] });

  const load = useCallback(async () => {
    if (!live) { setLoading(false); return; }
    fetchMyPlans().then((m) => setPlans({ joined: m.joined, mine: m.mine })).catch(() => {});
    try {
      const items = await myBookings();
      setBookings(items);
      // The rest of the app (confirmation, request sent) reads the store's copy: hand it this list
      // rather than fetching the same one again.
      void syncBookings(items).catch(() => {});
    } catch {
      /* keep what is shown */
    } finally {
      setLoading(false);
    }
  }, [live, syncBookings]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const swap = (np: TripPlan) => setPlans((p) => ({
    joined: p.joined.map((x) => (x.id === np.id ? np : x)),
    mine: p.mine.map((x) => (x.id === np.id ? np : x)),
  }));
  const hasPlans = !business && (plans.joined.length > 0 || plans.mine.length > 0);
  const head = <PageHead title={t('mtTitle')} />;

  if (!state.signedIn) {
    return (
      <Screen>
        <ScreenHeader />
        <Body contentContainerStyle={styles.page}>
          {head}
          <Box style={styles.empty} testID="trips-guest">
            <Icon name="bag" size={24} color={c.ink7} />
            <AgText variant="body" color={c.ink7} style={styles.center}>{t('mtNone')}</AgText>
            <Button go label={t('mtFind')} onPress={() => router.push('/' as never)} testID="trips-find-place" />
            <Button variant="text" size="sm" label={t('agLogin')} onPress={() => router.push('/(onboarding)/login?next=/trips' as never)} testID="trips-login" />
          </Box>
        </Body>
      </Screen>
    );
  }

  const tiles = tileBuckets(bookings);
  // Newest first, as the server sends them.
  const shown = tiles[filter];
  const places = new Set(tiles.completed.map((b) => b.listing?.location).filter(Boolean)).size;

  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={30} contentContainerStyle={styles.page}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={c.r} />}>
        {head}

        {business ? (
          <Box tone="blush" style={styles.hostBand} testID="trips-host-band">
            <View style={[styles.micon, { backgroundColor: c.surface }]}><Icon name="bag" size={18} color={c.r} /></View>
            <AgText variant="small" color={c.inkStrong} style={{ flex: 1, minWidth: 180 }}>{t('mtHostBanner')}</AgText>
            <Button size="sm" go label={t('mtYourListings')} onPress={() => router.push('/provider/listings' as never)} />
          </Box>
        ) : null}

        {loading ? (
          <ActivityIndicator color={c.r} style={{ marginTop: 24 }} />
        ) : bookings.length === 0 && hasPlans ? null : bookings.length === 0 ? (
          <Box style={styles.empty} testID="trips-empty">
            <Icon name="bag" size={24} color={c.ink7} />
            <AgText variant="body" color={c.ink7} style={styles.center}>{t('mtNone')}</AgText>
            <Button go label={t('mtFind')} onPress={() => router.push('/explore' as never)} testID="trips-find-place" />
          </Box>
        ) : (
          <>
            <View accessibilityRole="radiogroup" accessibilityLabel={t('mtFilter')} style={styles.tdash} testID="trip-stats">
              {TILES.map(({ key, icon, label }) => {
                const on = filter === key;
                return (
                  <Press key={key} accessibilityRole="button" accessibilityState={{ selected: on }}
                    accessibilityLabel={`${t(label)} ${tiles[key].length}`}
                    onPress={() => setFilter(on ? 'all' : key)}
                    style={[styles.tile, on && { borderColor: c.r, backgroundColor: c.rTint }]} testID={`trip-stat-${key}`}>
                    <Icon name={icon} size={16} color={c.rPress} />
                    <View style={[styles.go, { backgroundColor: c.blush2 }]}><Icon name="arrowne" size={12} color={c.rPress} /></View>
                    <AgText style={styles.tileN} color={c.inkStrong}>{String(tiles[key].length).padStart(2, '0')}</AgText>
                    <AgText style={styles.tileL} color={c.inkMuted} numberOfLines={1}>{t(label)}</AgText>
                  </Press>
                );
              })}
            </View>
            {places > 0 ? (
              <View style={styles.sum} testID="trip-summary">
                <Icon name="pin" size={14} color={c.r} />
                <AgText variant="small" style={{ letterSpacing: 0.5 }}>
                  {t('mtPlaces')} <AgText variant="small" color={c.inkStrong} style={{ fontFamily: 'NotoSans_500Medium' }}>{String(places).padStart(2, '0')}</AgText>
                </AgText>
              </View>
            ) : null}
            {filter !== 'all' ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
                <AgText variant="small">{t(TILES.find((x) => x.key === filter)!.label)} · </AgText>
                <Press accessibilityRole="button" onPress={() => setFilter('all')} testID="trip-filter-all">
                  <AgText variant="small" color={c.r} style={{ fontFamily: 'NotoSans_500Medium' }}>{t('mtAll')}</AgText>
                </Press>
              </View>
            ) : null}
            {shown.length === 0 && filter !== 'all' ? (
              <Box style={styles.empty} testID="trip-filter-empty">
                <Icon name="bag" size={24} color={c.ink7} />
                <AgText variant="body" color={c.ink7} style={styles.center}>{t(EMPTY_FILTERED[filter])}</AgText>
                <Button go label={t('mtFind')} onPress={() => router.push('/explore' as never)} />
              </Box>
            ) : (
              shown.map((b) => <TripCard key={b.id} booking={b} onChanged={() => void load()} />)
            )}
          </>
        )}

        {hasPlans && plans.joined.length > 0 ? (
          <View style={{ gap: 12 }} testID="trips-joined-plans">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="t_trip" size={20} color={c.r} />
              <AgText variant="section" accessibilityRole="header">{t('plTjH')}</AgText>
            </View>
            {plans.joined.map((p) => <PlanCard key={p.id} plan={p} onChange={swap} />)}
          </View>
        ) : null}
        {hasPlans && plans.mine.length > 0 ? (
          <View style={{ gap: 12 }} testID="trips-my-plans">
            <AgText variant="section" accessibilityRole="header">{t('plTjMy')}</AgText>
            {plans.mine.map((p) => <PlanCard key={p.id} plan={p} onChange={swap} />)}
          </View>
        ) : null}

        <MyDeliveries />
      </Body>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  page: { gap: 16, paddingTop: 4 },
  center: { textAlign: 'center' },
  // .ag-account-empty
  empty: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 12, gap: 10 },
  hostBand: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  micon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  // .ag-account-tdash: four tiles in a row.
  tdash: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 2, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
  go: { position: 'absolute', top: 9, right: 9, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tileN: { fontFamily: 'NotoSans_500Medium', fontSize: 22, lineHeight: 26, letterSpacing: -0.2, fontVariant: ['tabular-nums'] },
  tileL: { fontFamily: 'NotoSans_500Medium', fontSize: 11, lineHeight: 14 },
  sum: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
