import AsyncStorage from '@react-native-async-storage/async-storage';
import { Redirect, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { AgText, Box, Button, Chip, Chips, Icon, MenuIcon, PageHead, Press, SearchPill, SecHead, Status, useAg, useAgStyles, type Ag, type IconName } from '@/ag';
import { MicButton, useVoice, voiceAvailable } from '@/ag/searchVoice';
import type { ProviderBookingDTO } from '@/api/types';
import { Body, Screen, ScreenHeader } from '@/components';
import { useMyListings } from '@/data/useMyListings';
import { formatTripDates } from '@/data/search';
import { useI18n } from '@/i18n';
import { useAudience } from '@/lib/audience';
import { addRecent, GROUP_MAX, hit, RECENT_MAX } from '@/lib/hostSearch';
import { isBookingNote, notificationTarget } from '@/lib/notificationLink';
import { relativeTime } from '@/lib/relativeTime';
import { BAND_ICON, stageStatus, TYPE_LABEL, type Stage } from '@/provider/bookings/bookingStage';
import { useStore, type AppNotification } from '@/state/store';

/** This phone's recent business searches (website 'aangan:recent-search-host'). */
const RECENT_KEY = 'aangan.recentSearchHost';

/** Where a booking stands, as the host's card reads it (bookingStage), from the server's row. */
function stageOf(b: ProviderBookingDTO): Stage {
  if (b.status === 'cancelled' || b.status === 'declined') return -1;
  if (b.completed) return 3;
  if (b.status === 'confirmed') return 2;
  if (b.status === 'accepted') return 1;
  return 0;
}

/**
 * Search in Business mode, as the website's SearchSheet for a host (components/SearchSheet.tsx
 * HostResults): the business's own bookings, listings and notifications, read once when it opens and
 * filtered as the host types (or speaks). The header's search opens it on the business side; a
 * traveller's search is Explore.
 */
export default function HostSearchScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const { side } = useAudience();
  const { state, markRead } = useStore();
  const { listings, bookings, loading, error, reload } = useMyListings();
  const [q, setQ] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [canListen] = useState(voiceAvailable);
  const voice = useVoice(setQ);

  useEffect(() => {
    AsyncStorage.getItem(RECENT_KEY)
      .then((raw) => {
        const list = JSON.parse(raw || '[]');
        if (Array.isArray(list)) setRecent(list.filter((x) => typeof x === 'string').slice(0, RECENT_MAX));
      })
      .catch(() => {});
  }, []);
  const saveRecent = (list: string[]) => {
    setRecent(list);
    void AsyncStorage.setItem(RECENT_KEY, JSON.stringify(list)).catch(() => {});
  };
  const remember = (term: string) => saveRecent(addRecent(recent, term));

  const term = q.trim();
  const typeOf = (b: ProviderBookingDTO) => b.listing_type || b.listing?.type || listings.find((l) => l.id === b.listing_id)?.type || 'homestay';
  const typeName = (type: string) => (TYPE_LABEL[type] ? t(TYPE_LABEL[type]) : type);

  const found = useMemo(() => {
    if (!term) return null;
    return {
      bookings: bookings.filter((b) => hit(term,
        b.customer?.name, b.id, b.listing?.title || b.listing_title, b.room_name, b.route_name, b.status,
        b.check_in, b.check_in && formatTripDates(b.check_in, b.check_out), typeName(typeOf(b)))),
      listings: listings.filter((l) => hit(term, l.title, l.location, l.type, l.type && typeName(l.type))),
      notes: state.notifications.filter((n) => hit(term, n.title, n.body)),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, bookings, listings, state.notifications, t]);

  if (side !== 'business') return <Redirect href={'/explore' as never} />;

  const go = (to: string) => {
    remember(term);
    router.push(to as never);
  };
  const openNote = (n: AppNotification) => {
    if (n.unread) markRead(n.id);
    remember(term);
    const target = notificationTarget(n, { bookings: state.bookings, isHost: !!state.provider, businessSide: true });
    if (target?.type === 'url') void Linking.openURL(target.url).catch(() => {});
    else router.push((target?.path ?? '/notifications') as never);
  };
  const more = (n: number) =>
    n > GROUP_MAX ? <AgText variant="small" style={styles.more}>{t('a3SearchMore', { count: n - GROUP_MAX })}</AgText> : null;
  const dateOf = (b: ProviderBookingDTO) =>
    b.check_in
      ? formatTripDates(b.check_in, b.check_out)
      : new Date(b.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const results = () => {
    if (error) {
      return (
        <View style={{ gap: 8 }} testID="search-sheet-error">
          <AgText variant="body" color={c.fail}>{t('a3SearchFailed')}</AgText>
          <Button variant="text" label={t('retry')} onPress={reload} style={{ alignSelf: 'flex-start' }} testID="search-sheet-retry" />
        </View>
      );
    }
    if (loading || !found) {
      return (
        <View style={styles.loading}>
          <ActivityIndicator size="small" color={c.r} />
          <AgText variant="small">{t('agBkLoading')}</AgText>
        </View>
      );
    }
    if (!found.bookings.length && !found.listings.length && !found.notes.length) {
      return (
        <Box testID="search-sheet-empty">
          <AgText variant="body">{t('a3HostSearchNone', { query: term })}</AgText>
        </Box>
      );
    }
    return (
      <View style={{ gap: 16 }} testID="search-sheet-results">
        {found.bookings.length ? (
          <View>
            <SecHead title={`${t('agTabBookings')} · ${found.bookings.length}`} />
            <Box style={styles.menu}>
              {found.bookings.slice(0, GROUP_MAX).map((b, i, arr) => {
                const st = stageStatus(stageOf(b), b.awaiting_host !== false, b.status === 'cancelled' && b.cancel_reason === 'no_show');
                return (
                  <Press key={b.id} accessibilityRole="button" onPress={() => go(`/(provider)/bookings?b=${encodeURIComponent(b.id)}`)}
                    style={[styles.row, i < arr.length - 1 && styles.rule]} testID={`search-booking-${b.id}`}>
                    <MenuIcon icon={(BAND_ICON[typeOf(b)] || 't_trip') as IconName} />
                    <View style={styles.lab}>
                      <AgText variant="body" color={c.inkStrong}>
                        {`${b.customer?.name || t('agBkGuest')} · ${b.listing?.title || b.listing_title}`}
                      </AgText>
                      <AgText variant="small">{dateOf(b)}</AgText>
                    </View>
                    <Status tone={st.tone}>{t(st.key)}</Status>
                  </Press>
                );
              })}
              {more(found.bookings.length)}
            </Box>
          </View>
        ) : null}
        {found.listings.length ? (
          <View>
            <SecHead title={`${t('hdYourListings')} · ${found.listings.length}`} />
            <Box style={styles.menu}>
              {found.listings.slice(0, GROUP_MAX).map((l, i, arr) => (
                <Press key={l.id ?? i} accessibilityRole="button" onPress={() => l.id && go(`/provider/listing-editor?id=${encodeURIComponent(l.id)}`)}
                  style={[styles.row, i < arr.length - 1 && styles.rule]} testID={`search-listing-${l.id}`}>
                  <MenuIcon icon={(BAND_ICON[l.type ?? ''] || 'home') as IconName} />
                  <View style={styles.lab}>
                    <AgText variant="body" color={c.inkStrong}>{l.title ?? ''}</AgText>
                    <AgText variant="small">{[l.type ? typeName(l.type) : '', l.location].filter(Boolean).join(' · ')}</AgText>
                  </View>
                </Press>
              ))}
              {more(found.listings.length)}
            </Box>
          </View>
        ) : null}
        {found.notes.length ? (
          <View>
            <SecHead title={`${t('activityTitle')} · ${found.notes.length}`} />
            <Box style={styles.menu}>
              {found.notes.slice(0, GROUP_MAX).map((n, i, arr) => (
                <Press key={n.id} accessibilityRole="button" onPress={() => openNote(n)}
                  style={[styles.row, i < arr.length - 1 && styles.rule]} testID={`search-note-${n.id}`}>
                  <MenuIcon icon={n.kind === 'announcement' ? 'news' : isBookingNote(n.kind) ? 't_trip' : 'bell'} />
                  <View style={styles.lab}>
                    <AgText variant={n.unread ? 'lead' : 'body'} color={c.inkStrong}>{n.title}</AgText>
                    {n.body ? <AgText variant="small" numberOfLines={2}>{n.body}</AgText> : null}
                    <AgText variant="small" color={c.inkFaint}>{relativeTime(n.at)}</AgText>
                  </View>
                </Press>
              ))}
              {more(found.notes.length)}
            </Box>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <Screen>
      <ScreenHeader />
      <Body padded={false} contentContainerStyle={styles.page} testID="search-sheet">
        <PageHead title={t('a3HostSearchTitle')} />
        <SearchPill value={q} onChange={setQ} onSubmit={() => remember(term)} placeholder={t('a3HostSearchPh')} testID="search-sheet-input"
          actions={canListen ? <MicButton voice={voice} testID="search-sheet-voice" /> : undefined} />
        {voice.listening ? <AgText variant="small" accessibilityLiveRegion="polite">{t('dxListening')}</AgText> : null}

        {!term && !voice.listening ? (
          recent.length ? (
            <View style={{ gap: 8 }} testID="search-recent">
              <SecHead title={t('a3RecentSearches')}
                action={<Button variant="text" size="sm" label={t('agClear')} onPress={() => saveRecent([])} testID="search-recent-clear" />} />
              <Chips>
                {recent.map((r) => (
                  <Chip key={r} label={r} icon="search" onPress={() => setQ(r)} testID="search-recent-item" />
                ))}
              </Chips>
            </View>
          ) : (
            <AgText variant="small">{t('a3HostSearchHint')}</AgText>
          )
        ) : null}

        {term && !voice.listening ? results() : null}
      </Body>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) =>
  StyleSheet.create({
    page: { gap: 16, paddingTop: 16, paddingBottom: 24, paddingHorizontal: 16 },
    menu: { gap: 0, paddingVertical: 4 },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: 12 },
    rule: { borderBottomWidth: 1, borderBottomColor: c.warmline },
    lab: { flex: 1, minWidth: 0, gap: 2 },
    more: { paddingHorizontal: 12, paddingBottom: 8 },
    loading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  });
