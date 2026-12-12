import type { ScrollViewInstance } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { AgText, Box, Button, Chip, Chips, Icon, useAg, useAgStyles, type Ag } from '@/ag';
import { myProvider, providerStats, type ProviderStatsDTO } from '@/api/endpoints';
import { Body, HostFeedbackCard, RequestCard, Screen } from '@/components';
import { useMyListings } from '@/data/useMyListings';
import { useI18n } from '@/i18n';
import { BAND_ICON, TYPE_LABEL } from '@/provider/bookings/bookingStage';
import { BookingFigures } from '@/provider/bookings/BookingFigures';
import { useStore, type Booking } from '@/state/store';

/**
 * The host's Bookings tab, laid out as the website's (ProviderDashboard ?s=bookings): the page
 * title and its line, a chip per listing for a host with more than one, every booking as the
 * website's host booking card (RequestCard: Accept / Decline on a request, Call / WhatsApp whenever
 * the server sends the guest's number), or an empty box with a way to the host's page; then the business figures and points,
 * and the feedback form for the aangan team at the bottom. A booking opened from a notification
 * (`?b=<id>`) shows every listing's bookings, scrolls to that card and marks it for a moment.
 */
export default function ProviderBookings() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const { state, pendingRequests, syncProviderInbox, usingApi } = useStore();
  const live = usingApi && state.signedIn;

  // The inbox is the server's, once there is one to ask.
  const [load, setLoad] = useState<'idle' | 'error'>('idle');
  const [refreshing, setRefreshing] = useState(false);
  const sync = useCallback(async () => {
    if (!live) return;
    try {
      await syncProviderInbox();
      setLoad('idle');
    } catch {
      setLoad('error');
    }
  }, [live, syncProviderInbox]);
  useEffect(() => {
    void sync();
  }, [sync]);

  // The figures' server totals and points, and the host page for the empty state's "My website".
  const [remote, setRemote] = useState<ProviderStatsDTO | null>(null);
  const [pagePath, setPagePath] = useState<string | null>(null);
  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    providerStats(controller.signal).then(setRemote).catch(() => {});
    myProvider(controller.signal).then((p) => setPagePath(p?.page_path ?? null)).catch(() => {});
    return () => controller.abort();
  }, [live]);

  // One listing at a time, as the website's "All listings" chips.
  const { listings, reload: reloadListings } = useMyListings();
  const [activeId, setActiveId] = useState<string | null>(null);
  const chips = useMemo(
    () =>
      listings
        .filter((l): l is typeof l & { id: string } => !!l.id)
        .map((l) => {
          const type = l.type ?? '';
          return { id: l.id, type, title: l.title ?? '', label: TYPE_LABEL[type] ? t(TYPE_LABEL[type]) : type };
        })
        // Type first ("Homestay · Rabi"), sorted by type then name, so two listings with the host's name tell apart.
        .sort((a, b) => a.label.localeCompare(b.label) || a.title.localeCompare(b.title)),
    [listings, t]
  );

  // Every booking against the host's listings: the server's inbox, or the local demo's requests
  // and confirmed bookings when there is no server.
  // Signed in, only the server's inbox (empty until it answers), never the host's own trips.
  const all: Booking[] = live
    ? state.providerLive
      ? state.providerRequests
      : []
    : [...pendingRequests, ...state.bookings.filter((b) => b.status === 'confirmed')];
  const loading = live && !state.providerLive && load !== 'error';
  const scoped = activeId ? all.filter((b) => b.subjectId === activeId) : all;

  // ?b=<id> (a notification): every listing's bookings, that card brought into view and marked
  // for a moment (website ProviderDashboard focusBooking, 2.4 s).
  const { b: focusParam } = useLocalSearchParams<{ b?: string | string[] }>();
  const focusId = Array.isArray(focusParam) ? focusParam[0] : focusParam;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const cardY = useRef<Record<string, number>>({});
  const [found, setFound] = useState<string | null>(null);
  const focusReady = !!focusId && all.some((b) => b.id === focusId);
  useEffect(() => {
    if (focusId) setActiveId(null);
  }, [focusId]);
  useEffect(() => {
    if (!focusId || !focusReady) return undefined;
    const go = setTimeout(() => {
      const y = cardY.current[focusId];
      if (y != null) scrollRef.current?.scrollTo({ y: Math.max(0, y - 80), animated: true });
      setFound(focusId);
    }, 60);
    const clear = setTimeout(() => setFound(null), 2460);
    return () => {
      clearTimeout(go);
      clearTimeout(clear);
    };
  }, [focusId, focusReady]);

  const onRefresh = async () => {
    setRefreshing(true);
    reloadListings();
    await sync();
    setRefreshing(false);
  };

  return (
    <Screen>
      <Body
        ref={scrollRef}
        padded={false}
        bottomPad={28}
        contentContainerStyle={styles.page}
        refreshControl={live ? <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={c.r} colors={[c.r]} /> : undefined}
        testID="bookings-page"
      >
        <View style={{ gap: 4 }}>
          <AgText variant="pageTitle" accessibilityRole="header" style={styles.title}>{t('agTabBookings')}</AgText>
          <AgText variant="small">{t('agBkSub')}</AgText>
        </View>

        {chips.length > 1 ? (
          <View accessibilityLabel={t('agBkChooseListing')} testID="bookings-listing-filter">
            <Chips scroll>
              <Chip label={t('agBkAllListings')} on={!activeId} onPress={() => setActiveId(null)} testID="bookings-listing-filter-all" />
              {chips.map((l) => (
                <Chip
                  key={l.id}
                  icon={BAND_ICON[l.type] ?? 'home'}
                  label={`${l.label} · ${l.title}`}
                  on={activeId === l.id}
                  onPress={() => setActiveId(l.id)}
                  testID={`bookings-listing-filter-${l.id}`}
                />
              ))}
            </Chips>
          </View>
        ) : null}

        {loading && !all.length ? (
          <View style={styles.loading} testID="bookings-loading">
            <ActivityIndicator color={c.r} />
          </View>
        ) : load === 'error' && !all.length ? (
          <Box style={styles.empty} testID="bookings-error">
            <AgText variant="small" style={{ textAlign: 'center' }}>{t('agBkLoadFailed')}</AgText>
            <Button size="sm" label={t('retry')} onPress={() => { setLoad('idle'); void sync(); }} testID="bookings-retry" />
          </Box>
        ) : scoped.length === 0 ? (
          <Box style={styles.empty} testID="bookings-empty">
            <Icon name="t_trip" size={32} color={c.r} />
            <AgText variant="small" style={{ textAlign: 'center' }}>{t('agBkEmpty')}</AgText>
            {pagePath ? (
              <Button go label={t('agBkMySite')} onPress={() => router.push(`/host${pagePath}` as never)} testID="bookings-my-site" />
            ) : null}
          </Box>
        ) : (
          scoped.map((b) => (
            <View
              key={b.id}
              onLayout={(e) => {
                cardY.current[b.id] = e.nativeEvent.layout.y;
              }}
            >
              <RequestCard booking={b} highlight={found === b.id} />
            </View>
          ))
        )}

        <BookingFigures
          bookings={scoped}
          oneListing={!!activeId}
          role={state.provider?.role}
          remote={remote}
          revenue={state.providerStats.revenue}
        />

        {live ? <HostFeedbackCard /> : null}
      </Body>
    </Screen>
  );
}

const makeStyles = (_: Ag) => StyleSheet.create({
  page: { paddingTop: 16, paddingHorizontal: 16, gap: 12 },
  // .ag-host-tabh: 28 over 32.
  title: { fontSize: 28, lineHeight: 32 },
  loading: { paddingVertical: 40, alignItems: 'center' },
  // .ag-host-empty
  empty: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 12 },
});
