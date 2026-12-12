import type { TextInputInstance } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, View, type TextInput } from 'react-native';

import { type Ag, AgText, Box, Button, Chip, Chips, Grid, Icon, ListRow, PageHead, SpotCard, StayCard, SelectField, Status, TextField, useAg, useAgStyles } from '@/ag';
import { MicButton, useVoice, voiceAvailable, VoicePanel } from '@/ag/searchVoice';
import { isApiEnabled } from '@/api/client';
import { appStatusOnce, listingsPage } from '@/api/discovery';
import type { RideQuery, SearchInterpretation } from '@/api/endpoints';
import type { ListingDTO } from '@/api/types';
import { Body, Screen, ScreenHeader } from '@/components';
import {
  ALL_LOCATIONS,
  CategoryFilters,
  FGroup,
  GridTileSkeleton,
  ListRowSkeleton,
  type SortOrder,
} from '@/components/category';
import { SuggestPlace } from '@/components/home';
import { DateRangePicker } from '@/components/DateRangePicker';
import { Press } from '@/ag/Press';
import { useI18n, type StringKey } from '@/i18n';
import {
  deliveryApplies,
  filterListings,
  formatDay,
  formatRange,
  GUEST_STEPS,
  journeyDay,
  KIND_LABEL,
  kindCounts,
  pageSizeFor,
  plainMatch,
  readTrip,
  resolveType,
  RIDE_PLACES,
  searchable,
  sortListings,
  SORTS,
  todayLocal,
  typeMatches,
} from '@/lib/discoveryFilters';
import { rememberRidePoint } from '@/lib/lastRidePoint';
import { distanceTo, kmLabel, placeFor, roadKm } from '@/lib/nearPlaces';
import { normalizeRoutes, tripMatch, type TripMatch } from '@/lib/routeFares';
import { useSearchLog } from '@/lib/searchLog';
import { describeSearch } from '@/lib/searchText';
import { findMeRoughly } from '@/location/live';
import { reopenCategorySheetAfterBack } from '@/state/categorySheet';
import { verifiedFirst } from '@/lib/verified';

/**
 * The website's category page (frontend/src/pages/Category.tsx): one screen behind every category,
 * the search across every kind (`all`) and Home's filter panel (`food`, `nature`). The filters live
 * in the address (loc, max, cab, entry, kind, del, sort, near, within, guests), so a list opened from
 * Home's panel or a shared link shows what was asked for.
 */

/** Each category's title and the eyebrow over it, as the website's HEAD (and Home's tiles). */
const TITLE: Record<string, StringKey> = {
  homestay: 'agTileStays',
  spot: 'agTileSpots',
  driver: 'agTileCars',
  shop: 'agTileShops',
  cafe: 'agCafesTitle',
  guide: 'agTileGuides',
  event: 'agFestivals',
  biodiversity: 'agNatureTitle',
};
const EYEBROW: Record<string, StringKey> = {
  homestay: 'homeStayLocal',
  driver: 'agEyebrowCars',
  spot: 'homeMustVisit',
  cafe: 'agEyebrowEat',
  shop: 'agEyebrowShop',
  guide: 'agEyebrowGuides',
  event: 'agEyebrowEvents',
  biodiversity: 'agEyebrowNature',
};
/** The website's cardOf: stay cards two across, spot cards for places, rows for the rest and for search. */
const STAY_TYPES = new Set(['homestay', 'driver', 'guide', 'cafe', 'shop']);
// Photo tiles two across: places, nature and festivals.
const SPOT_TYPES = new Set(['spot', 'biodiversity', 'event']);
const BOOKABLE = new Set(['homestay', 'driver', 'guide']);
const MATCH_RANK: Record<string, number> = { covers: 0, serves: 1, unlisted: 2, other: 3 };

/** Where distances on the cards are measured from until the traveller turns on My location. */
const TOWN = placeFor('darjeeling') as { lat: number; lng: number };

type Params = Record<string, string | undefined>;
type Row = ListingDTO & { _km?: string };
type Smart = { key: string; q: string; items: ListingDTO[]; search: (SearchInterpretation & { fallback?: boolean }) | null; next: number | null; total: number | null };

export default function CategoryScreen() {
  const params = useLocalSearchParams() as Params;
  // A new category starts clean: filters from one page never carry into the next.
  return <CategoryPage key={String(params.type ?? '')} params={params} />;
}

function CategoryPage({ params }: { params: Params }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();

  // The sheet tags its links `from=categories`, but `from` is also the driver search's start
  // point, so the tag is told apart by its value.
  const fromSheet = params.from === 'categories';
  const from = fromSheet ? '' : String(params.from ?? '');
  const to = String(params.to ?? '');
  const q = String(params.q ?? params.dest ?? '');

  // Home's filter panel says 'food' (cafes and shops) and 'nature' (biodiversity); `all` is every kind.
  const { type, apiType } = resolveType(params.type);
  const keepType = useCallback((list: ListingDTO[]) => (type === 'food' ? list.filter((it) => typeMatches('food', String(it.type))) : list), [type]);
  const pageSize = pageSizeFor(apiType);
  const isRide = type === 'driver';

  const trip = readTrip(params);
  const today = todayLocal();
  // Find a ride's day: only the drivers free that day (server: not switched off, no accepted or
  // confirmed booking on it).
  const availableOn = isRide ? journeyDay(trip.checkIn, today) : '';

  // Opened from the Categories sheet: going back returns to the sheet, by the header's arrow or
  // by Android's back gesture.
  const goBack = useCallback(() => {
    if (fromSheet) reopenCategorySheetAfterBack();
    if (router.canGoBack()) router.back();
    else router.replace('/(tourist)/home');
  }, [fromSheet]);
  useFocusEffect(
    useCallback(() => {
      if (!fromSheet) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        reopenCategorySheetAfterBack();
        return false;
      });
      return () => sub.remove();
    }, [fromSheet]),
  );

  // TEMPORARY(legal-pause): home delivery can be switched off by the team (GET /app/status).
  const [deliveryOn, setDeliveryOn] = useState(false);
  useEffect(() => {
    if (!isApiEnabled()) return;
    appStatusOnce().then((s) => setDeliveryOn(s?.home_delivery === true)).catch(() => {});
  }, []);

  /* ---------- filters, read from the address once ---------- */
  const [searchQuery, setSearchQuery] = useState(q);
  const [location, setLocation] = useState(() => params.loc || ALL_LOCATIONS);
  const [sortOrder, setSortOrder] = useState<SortOrder>(() => (SORTS.has(String(params.sort)) ? params.sort : 'recommended') as SortOrder);
  const [maxPrice, setMaxPrice] = useState<number | undefined>(() => Number(params.max) || undefined);
  const [cab, setCab] = useState(() => params.cab || 'all');
  const [entry, setEntry] = useState(() => params.entry || 'all');
  const [kind, setKind] = useState(() => params.kind || '');
  // Home delivery is for cafes and shops only, and only while the team has it on.
  const [deliversOn, setDelivers] = useState(() => params.del === '1');
  const delivers = deliversOn && deliveryApplies(type, deliveryOn);

  // Board: "Filter > by proximity & by price". Where the traveller is, and how far they will go.
  const [near, setNear] = useState<{ lat: number; lng: number } | null>(null);
  // The town Home handed over (?near=Ghum): distances are measured from it and it is named, not
  // passed off as "My location". '' for the traveller's own position.
  const [nearTown, setNearTown] = useState('');
  const [radius, setRadius] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [locErr, setLocErr] = useState('');
  const locate = () => {
    setLocErr('');
    setNearTown('');
    setLocating(true);
    findMeRoughly()
      .then(setNear)
      .catch((err: Error) => setLocErr(err.message || t('dxNoLocation')))
      .finally(() => setLocating(false));
  };
  const nearOff = () => { setNear(null); setNearTown(''); setRadius(null); };

  // Filters handed over by Home's filter panel (?near=me|<place>&within=<km>): read once when the
  // page opens; after that the filters drive the address, not the other way round.
  useEffect(() => {
    const nearParam = String(params.near || '');
    if (nearParam === 'me') locate();
    else if (nearParam) {
      const at = placeFor(nearParam);
      if (at) { setNear(at); setNearTown(nearParam); }
    }
    const within = Number(params.within) || 0;
    if (nearParam && within > 0) setRadius(within);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the address in step with the filters, as the website does.
  const firstSync = useRef(true);
  useEffect(() => {
    if (firstSync.current) { firstSync.current = false; return; }
    router.setParams({
      loc: location !== ALL_LOCATIONS ? location : undefined,
      max: maxPrice ? String(maxPrice) : undefined,
      cab: cab !== 'all' ? cab : undefined,
      entry: entry !== 'all' ? entry : undefined,
      kind: kind || undefined,
      del: deliversOn ? '1' : undefined,
      sort: sortOrder !== 'recommended' ? sortOrder : undefined,
      near: near ? (nearTown || 'me') : undefined,
      within: near && radius ? String(radius) : undefined,
    } as never);
  }, [location, maxPrice, cab, entry, kind, deliversOn, sortOrder, near, nearTown, radius]);

  /* ---------- the list, a page at a time ---------- */
  // Drivers: the trip, the place filter and My location go to the server (lib/driverMatch.ts),
  // which weighs every driver and pages after.
  const ride: RideQuery | undefined = isRide ? {
    from: from || undefined,
    to: to || undefined,
    place: location !== ALL_LOCATIONS ? location : undefined,
    near,
    within: radius,
  } : undefined;
  const listKey = JSON.stringify([type, availableOn, ride ?? null]);
  const listKeyRef = useRef(listKey);
  listKeyRef.current = listKey;
  const ask = { type: apiType, limit: pageSize, available_on: availableOn || undefined, ride };

  // Home's Car & Driver section then starts from where this traveller rides (lib/lastRidePoint.ts).
  useEffect(() => {
    if (isRide) rememberRidePoint(near ?? placeFor(from) ?? placeFor(to));
  }, [isRide, near, from, to]);

  const [items, setItems] = useState<ListingDTO[]>([]);
  const [loading, setLoading] = useState(isApiEnabled());
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreErr, setMoreErr] = useState('');
  const [elsewhere, setElsewhere] = useState<ListingDTO[]>([]);

  useEffect(() => {
    const ctl = new AbortController();
    setLoading(true);
    setElsewhere([]);
    setNextOffset(null);
    listingsPage(ask, ctl.signal)
      .then((r) => { setItems(keepType(r.items)); setNextOffset(r.next_offset); })
      .catch(() => { if (!ctl.signal.aborted) setItems([]); })
      .finally(() => { if (!ctl.signal.aborted) setLoading(false); });
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the list by value
  }, [listKey]);

  /* ---------- the smart search ---------- */
  // Server lib/searchIndex.ts: intent, budget, local spellings and typos, best match first. Asked
  // once typing pauses; the last answer stays on screen (dimmed) while the next one loads.
  const term = searchQuery.trim();
  // Without a server, listingsPage searches the bundled sample listings word by word.
  const sqEnabled = searchable(term);
  const sqKey = `${listKey}|${term}`;
  const [smart, setSmart] = useState<Smart | null>(null);
  const [failedKey, setFailedKey] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!sqEnabled) return undefined;
    const ctl = new AbortController();
    setFailedKey('');
    const timer = setTimeout(() => {
      listingsPage({ ...ask, q: term }, ctl.signal)
        .then((r) => setSmart({ key: sqKey, q: term, items: keepType(r.items), search: r.search, next: r.next_offset, total: r.total }))
        .catch(() => { if (!ctl.signal.aborted) setFailedKey(sqKey); });
    }, 250);
    return () => { clearTimeout(timer); ctl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sqKey, sqEnabled, retry]);
  const fresh = !!smart && smart.key === sqKey;
  const smartFailed = !!term && sqEnabled && failedKey === sqKey;
  const smartPending = !!term && sqEnabled && !fresh && !smartFailed;
  const showStale = smartPending && !!smart && smart.items.length > 0;

  /* ---------- what is shown ---------- */
  // A driver's routes as the server matched them (trip_match), else as read here (an older server).
  const tripOf = (it: ListingDTO): string => it.trip_match
    ?? ({ covers: 'covers', unlisted: 'unlisted', no: 'other' } as Record<TripMatch, string>)[tripMatch(normalizeRoutes(it.extras?.routes), from, to)];
  const routeTrip = [from.trim(), to.trim()].filter(Boolean).join(' → ');
  // Where a driver's distance is measured from: the traveller, else the pickup, else the place.
  const rideRef = useMemo(() => near ?? placeFor(from) ?? placeFor(to) ?? placeFor(location !== ALL_LOCATIONS ? location : ''),
    [near, from, to, location]);

  // The kind chips on spots and nature, with how many of each (prototype layout.js).
  // Place-kind filters for places and nature (festivals have no kinds).
  const kinds = useMemo(() => (SPOT_TYPES.has(type) && type !== 'event' ? kindCounts(items) : []), [items, type]);

  const results = useMemo<Row[]>(() => {
    let list: ListingDTO[] = term && sqEnabled && smart ? [...smart.items] : plainMatch(items, term);
    list = filterListings(list, {
      type, place: location !== ALL_LOCATIONS ? location : '', maxPrice, cab, entry, kind, delivers, guests: trip.guests,
    });
    let rows: Row[];
    if (isRide) {
      // Drivers: filtered and ordered by the server; its straight-line km becomes a road estimate.
      rows = list.map((it) => {
        const d = it.distance_km != null && rideRef
          ? { km: roadKm(Number(it.distance_km), rideRef, placeFor(it.location)), approx: true }
          : distanceTo(rideRef ?? TOWN, it);
        return { ...it, _km: d ? kmLabel(d) : undefined };
      });
    } else if (near) {
      rows = list
        .map((it) => ({ it, d: distanceTo(near, it) }))
        .filter(({ d }) => radius === null || (d !== null && d.km <= radius))
        .sort((a, b) => (a.d?.km ?? 1e9) - (b.d?.km ?? 1e9))
        .map(({ it, d }) => ({ ...it, _km: d ? kmLabel(d) : undefined }));
    } else {
      // Always how far a place is: from town until My location is on.
      rows = list.map((it) => { const d = distanceTo(TOWN, it); return { ...it, _km: d ? kmLabel(d) : undefined }; });
    }
    // Recommended order: aangan Verified homestays, drivers and guides first. A price or name sort the traveller picks wins.
    rows = sortOrder === 'recommended' ? verifiedFirst(rows) : sortListings(rows, sortOrder);
    // A trip search lists the drivers who cover it first, then those who work at the pickup, then
    // the rest, each group in the chosen order.
    if (isRide && routeTrip) {
      rows = rows.map((it, i) => ({ it, i }))
        .sort((a, b) => (MATCH_RANK[tripOf(a.it)] ?? 3) - (MATCH_RANK[tripOf(b.it)] ?? 3) || a.i - b.i)
        .map(({ it }) => it);
    }
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, term, sqEnabled, smart, type, location, maxPrice, cab, entry, kind, delivers, trip.guests, isRide, near, radius, sortOrder, rideRef, routeTrip]);

  const searching = !!(q || routeTrip || term);
  // Any filter on: an empty list then means "nothing matches these filters", not "nothing here".
  const filtering = location !== ALL_LOCATIONS || !!maxPrice || cab !== 'all' || entry !== 'all'
    || !!kind || delivers || !!near || trip.guests > 1;
  // None of the words matched, and the server listed every listing of the kind they named instead.
  const noExact = !smartPending && !!term && !!smart?.search?.fallback && results.length > 0;
  const otherKindKey = TITLE[smart?.search?.type || type] ?? 'agTileShops';
  const otherKind = t(otherKindKey).toLocaleLowerCase();

  // A type-scoped search that finds nothing is not the same answer as "there is nothing here".
  const fallbackTerm = q || term || to.trim() || from.trim();
  useEffect(() => {
    if (loading || !searching || !type || results.length > 0 || !fallbackTerm || !isApiEnabled()) return undefined;
    const ctl = new AbortController();
    listingsPage({ q: fallbackTerm, limit: 12 }, ctl.signal)
      .then((r) => setElsewhere(r.items.filter((it) => it.type !== type)))
      .catch(() => { if (!ctl.signal.aborted) setElsewhere([]); });
    return () => ctl.abort();
  }, [loading, searching, type, results.length, fallbackTerm]);

  /* ---------- Load more ---------- */
  const fromSmart = !!term && fresh;
  const moreFrom = fromSmart ? smart?.next ?? null : nextOffset;
  const more = async () => {
    if (moreFrom == null || loadingMore) return;
    const key = listKeyRef.current;
    const smartKey = sqKey;
    setLoadingMore(true);
    setMoreErr('');
    try {
      // `food` is kept here, not by the server, so a page can hold none of it: keep going (a few
      // pages at most) until something new shows or the list ends.
      let offset: number | null = moreFrom;
      let page: ListingDTO[] = [];
      for (let tries = 0; offset != null && page.length === 0 && tries < 5; tries += 1) {
        const r = await listingsPage({ ...ask, ...(fromSmart ? { q: term } : {}), offset });
        if (listKeyRef.current !== key) return;
        page = keepType(r.items);
        offset = r.next_offset;
      }
      const next = offset;
      const append = (list: ListingDTO[]) => {
        const have = new Set(list.map((it) => it.id));
        return [...list, ...page.filter((it) => !have.has(it.id))];
      };
      if (fromSmart) setSmart((s) => (s && s.key === smartKey ? { ...s, items: append(s.items), next } : s));
      else { setItems(append); setNextOffset(next); }
    } catch {
      setMoreErr(t('d3LoadMoreFailed'));
    } finally {
      setLoadingMore(false);
    }
  };

  /* ---------- voice search ---------- */
  // The words the last voice search heard, while they are still the search: an empty list then asks
  // "did we hear you right?" and offers to speak again or type.
  const [voiceQuery, setVoiceQuery] = useState('');
  const voiceBefore = useRef('');
  const inputRef = useRef<TextInputInstance>(null);
  const [canListen] = useState(voiceAvailable);
  const onSearch = (v: string) => {
    setSearchQuery(v);
    if (voiceQuery && v.trim() !== voiceQuery) setVoiceQuery('');
    if (!v.trim() && params.q) router.setParams({ q: undefined } as never);
  };
  const voice = useVoice(
    onSearch,
    // Cancelled (null): the search went back to what it was, and so does this.
    (text) => setVoiceQuery(text === null ? voiceBefore.current : text.trim()),
    () => { voiceBefore.current = voiceQuery; setVoiceQuery(''); },
  );
  const heardByVoice = !!voiceQuery && voiceQuery === term;

  // The search log (lib/searchLog.ts): the typed or spoken words once their results have settled,
  // and the result opened. Anonymous; see the Privacy Policy, 1.5.
  useSearchLog(term ? {
    q: term,
    type: type || null,
    surface: 'category',
    source: heardByVoice ? 'voice' : 'typed',
    results: noExact ? 0 : (fresh ? (smart?.total ?? results.length) : results.length),
    fallback: !!smart?.search?.fallback,
  } : null, !loading && !smartPending && !smartFailed && fresh, results.map((r) => String(r.id)));

  const resetFilters = () => {
    setSearchQuery('');
    setLocation(ALL_LOCATIONS);
    setSortOrder('recommended');
    setMaxPrice(undefined);
    setCab('all');
    setEntry('all');
    setKind('');
    setDelivers(false);
    nearOff();
    router.setParams({ q: undefined, dest: undefined, guests: undefined, adults: undefined, children: undefined } as never);
  };
  const setGuests = (n: number) => router.setParams({ guests: n === 1 ? undefined : String(n), adults: undefined, children: undefined } as never);

  /* ---------- where a card opens ---------- */
  // The stay search goes with a homestay; a driver from a route search carries where from and to.
  const staySearch = useMemo(() => {
    const s = new URLSearchParams();
    if (trip.checkIn) s.set('in', trip.checkIn);
    if (trip.checkOut) s.set('out', trip.checkOut);
    if (trip.guests > 1) s.set('adults', String(trip.guests));
    if (params.rooms) s.set('rooms', String(params.rooms));
    if (params.dest) s.set('dest', String(params.dest));
    return s.toString();
  }, [trip.checkIn, trip.checkOut, trip.guests, params.rooms, params.dest]);
  const rideQuery = useMemo(() => {
    const s = new URLSearchParams();
    if (from) s.set('from', from);
    if (to) s.set('to', to);
    if (trip.checkIn) s.set('in', trip.checkIn);
    // The trip's end and people too, as the website's tripSuffix: passengers used to reset to 1.
    if (trip.checkOut) s.set('out', trip.checkOut);
    if (trip.guests > 1) s.set('guests', String(trip.guests));
    return s.toString();
  }, [from, to, trip.checkIn, trip.checkOut, trip.guests]);

  const head = EYEBROW[type] ? { eyebrow: t(EYEBROW[type]), title: t(TITLE[type]) } : null;
  // The search words sit in the search box just below, so the title never repeats them.
  const title = head ? head.title : t('d3Search');
  const eyebrow = head ? head.eyebrow : t('agExplore');
  const dateSummary = trip.checkIn && trip.checkOut
    ? formatRange(trip.checkIn, trip.checkOut)
    : trip.checkIn ? t('d3FromDate', { date: formatDay(trip.checkIn) })
      : trip.checkOut ? t('d3UntilDate', { date: formatDay(trip.checkOut) }) : '';

  // Across every kind (search): one row per result, as the prototype lists them.
  const asRows = !type || !(STAY_TYPES.has(type) || SPOT_TYPES.has(type));
  const cardOf = (it: Row, i: number) => {
    if (asRows || !(STAY_TYPES.has(String(it.type)) || SPOT_TYPES.has(String(it.type)))) {
      return <ListRow key={it.id} it={it} alt={i % 2 === 1} query={staySearch} km={near ? it._km : undefined} testID={`grid-tile-${it.id}`} />;
    }
    if (SPOT_TYPES.has(String(it.type))) return <SpotCard it={it} testID={`grid-tile-${it.id}`} />;
    return (
      <StayCard it={it} alt={i % 2 === 1} selfie={it.type === 'driver'} km={it._km}
        query={it.type === 'driver' ? rideQuery : staySearch}
        ctaLabel={BOOKABLE.has(String(it.type)) ? t('agReserve') : t('agView')} testID={`grid-tile-${it.id}`} />
    );
  };
  const resultsOf = (list: Row[]) => {
    if (asRows) return <View style={{ gap: 10 }} testID="category-results">{list.map((it, i) => cardOf(it, i))}</View>;
    // After the drivers who cover the trip, the ones who may also do it, under their own heading.
    const groups = isRide && routeTrip
      ? [list.filter((it) => tripOf(it) === 'covers'), list.filter((it) => tripOf(it) !== 'covers')]
      : [list, []];
    return (
      <View testID="category-results">
        {groups.map((group, g) => (group.length ? (
          <View key={g} style={{ gap: 10, marginTop: g ? 16 : 0 }}>
            {g ? (
              <View testID="trip-unlisted-heading" style={{ gap: 2 }}>
                <AgText variant="section">{t('tripUnlistedTitle')}</AgText>
                <AgText variant="small">{t('tripUnlistedBody')}</AgText>
              </View>
            ) : null}
            <Grid items={group} n={2} gap={12} render={(it: Row, i) => cardOf(it, i)} />
          </View>
        ) : null))}
      </View>
    );
  };
  const skeletons = asRows
    ? <View style={{ gap: 10 }}>{[0, 1, 2, 3, 4].map((i) => <ListRowSkeleton key={i} />)}</View>
    : <Grid items={[0, 1, 2, 3, 4, 5]} n={2} gap={12} render={() => <GridTileSkeleton />} />;

  // Nothing matched what the mic heard: say what we heard, ask if it was right, offer to speak again or type.
  const voiceNoMatch = (
    <Box style={styles.empty} testID="voice-no-results">
      <Icon name="mic" size={24} color={c.r} />
      <AgText variant="body" color={c.inkStrong} style={styles.center}>{t('d3VoiceNone', { query: voiceQuery })}</AgText>
      <AgText variant="small" style={styles.center}>{t('d3VoiceAsk')}</AgText>
      <View style={styles.row}>
        <Button icon="mic" label={t('d3VoiceAgain')} onPress={voice.start} testID="voice-again" />
        <Button icon="search" label={t('d3VoiceType')} onPress={() => { setVoiceQuery(''); voice.clearError(); inputRef.current?.focus(); }} testID="voice-type" />
      </View>
      {type ? (
        <Button go icon="search" label={t('agSearchAll')} onPress={() => router.push(`/category/all?q=${encodeURIComponent(voiceQuery)}` as never)} testID="search-all-categories" />
      ) : null}
    </Box>
  );

  const applied = [
    location !== ALL_LOCATIONS && { k: 'loc', label: location, off: () => setLocation(ALL_LOCATIONS) },
    !!near && { k: 'near', label: radius ? `${t('d3Within')} ${radius} km` : (nearTown || t('agMyLocation')), off: nearOff },
    !!maxPrice && { k: 'max', label: `≤ ₹${maxPrice.toLocaleString('en-IN')}`, off: () => setMaxPrice(undefined) },
    cab !== 'all' && { k: 'cab', label: cab === 'suv' ? t('filterSuv') : t('filterHatchback'), off: () => setCab('all') },
    entry !== 'all' && { k: 'entry', label: entry === 'free' ? t('filterFreeEntry') : t('filterPaidEntry'), off: () => setEntry('all') },
    !!kind && { k: 'kind', label: KIND_LABEL[kind] ? t(KIND_LABEL[kind]) : kind, off: () => setKind('') },
    delivers && { k: 'del', label: t('d3Delivers'), off: () => setDelivers(false) },
    trip.guests > 1 && { k: 'guests', label: t('widgetGuests', { count: trip.guests }), off: () => setGuests(1) },
  ].filter(Boolean) as { k: string; label: string; off: () => void }[];

  const countLine = loading || smartPending ? t('d3Loading') : t('categoryResults', { count: noExact ? 0 : results.length });

  return (
    <Screen>
      <ScreenHeader onBack={goBack} />
      <Body padded={false} contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, gap: 12 }}>
        <PageHead eyebrow={eyebrow} title={title} />

        {!isRide && (dateSummary || trip.guests > 1) ? (
          <View style={styles.row} testID="trip-summary">
            {dateSummary ? <Status tone="info">{dateSummary}</Status> : null}
            {trip.guests > 1 ? <Status tone="info">{t('widgetGuests', { count: trip.guests })}</Status> : null}
          </View>
        ) : null}

        {isRide ? (
          <>
            <RideSearch
              from={from}
              to={to}
              date={availableOn}
              today={today}
              people={trip.guests}
              onSearch={(f, tt, d, n) => router.setParams({ from: f, to: tt, check_in: d || undefined, in: undefined, guests: n > 1 ? String(n) : undefined, adults: undefined, children: undefined } as never)}
              onClear={() => router.setParams({ from: undefined, to: undefined } as never)}
            />
            <AgText variant="section" accessibilityRole="header">{routeTrip ? t('agAllDrivers') : t('d3Drivers')}</AgText>
            {availableOn ? <AgText variant="small" testID="ride-free-on">{t('d3RsFreeOn', { date: formatDay(availableOn) })}</AgText> : null}
          </>
        ) : null}

        {/* Drivers: the ride search above is the whole top section (from, to, date, persons). */}
        {isRide ? null : (
        <CategoryFilters
          type={type}
          search={searchQuery}
          onSearch={onSearch}
          inputRef={inputRef}
          mic={canListen ? <MicButton voice={voice} testID="category-voice" /> : null}
          location={location}
          onLocation={setLocation}
          sort={sortOrder}
          onSort={setSortOrder}
          maxPrice={maxPrice}
          onMaxPrice={setMaxPrice}
          cab={cab}
          onCab={setCab}
          entry={entry}
          onEntry={setEntry}
          onReset={resetFilters}
          totalCount={results.length}
          extraActive={!!near || (type === 'homestay' && trip.guests > 1) || delivers || !!kind}
          nearOn={!!near}
          onNearOff={nearOff}
          nearError={locErr}
          nearSlot={(
            <Chip
              label={locating ? t('agFindingYou') : nearTown || t('agMyLocation')}
              icon="locate"
              on={!!near}
              onPress={locating ? undefined : near ? nearOff : () => { setLocation(ALL_LOCATIONS); locate(); }}
              testID="near-me-toggle"
            />
          )}
        >
          {near ? (
            <FGroup legend={t('d3HowFar', { place: nearTown || t('dxYou') })} testID="near-me">
              {[null, 5, 10, 25].map((km) => (
                <Chip key={String(km)} label={km ? t('dxKm', { km }) : t('agAnyDistance')} on={radius === km}
                  onPress={() => setRadius(km)} testID={`near-${km ?? 'any'}`} />
              ))}
            </FGroup>
          ) : null}
          {type === 'homestay' ? (
            <FGroup legend={t('d3Guests')} testID="guest-filter">
              {GUEST_STEPS.map((n) => (
                <Chip key={n} label={n === 1 ? t('d3Any') : `${n}+`} on={n === 1 ? trip.guests <= 1 : trip.guests === n}
                  onPress={() => setGuests(n)} testID={`guest-filter-${n}`} />
              ))}
            </FGroup>
          ) : null}
        </CategoryFilters>
        )}
        <VoicePanel voice={voice} />

        {smart?.search && fresh && describeSearch(smart.search, type || undefined).length + (smart.search.corrected ? 1 : 0) > 0 ? (
          <View style={styles.row} testID="search-understood">
            {describeSearch(smart.search, type || undefined).length ? (
              <AgText variant="small" color={c.r} style={{ fontFamily: 'NotoSans_500Medium' }}>
                {describeSearch(smart.search, type || undefined).join(' · ')}
              </AgText>
            ) : null}
            {smart.search.corrected ? (
              <Pressable onPress={() => {
                const text = smart.search!.corrected as string;
                if (params.q) router.setParams({ q: text } as never);
                setSearchQuery(text);
              }} testID="search-did-you-mean">
                <AgText variant="small">
                  {t('agDidYouMean')} <AgText variant="small" color={c.r} style={{ fontFamily: 'NotoSans_600SemiBold' }}>{smart.search.corrected}</AgText>
                </AgText>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {kinds.length > 0 ? (
          <View accessibilityLabel={t('d3Kind')} testID="kind-chips">
            <Chips scroll>
              {[{ k: '', n: items.length }, ...kinds].map(({ k, n }) => (
                <Chip key={k || 'all'} label={k ? t(KIND_LABEL[k] ?? 'dxKpAttraction') : t('d3KAll')} count={n} on={kind === k}
                  onPress={() => setKind(k)} testID={`kind-${k || 'all'}`} />
              ))}
            </Chips>
          </View>
        ) : null}

        {deliveryApplies(type, deliveryOn) ? (
          <Chips scroll>
            <Chip label={t('d3Delivers')} on={delivers} onPress={() => setDelivers((v) => !v)} testID="category-delivers" />
          </Chips>
        ) : null}

        {filtering && applied.length ? (
          <Chips scroll>
            {applied.map((a) => (
              <Chip key={a.k} label={a.label} on icon={<Icon name="close" size={12} color={c.onR} />} onPress={a.off} testID={`applied-${a.k}`} />
            ))}
          </Chips>
        ) : null}

        {searching || filtering ? (
          <AgText variant="small" accessibilityLiveRegion="polite" testID="category-count">{countLine}</AgText>
        ) : null}

        {smartFailed ? (
          <View style={styles.row} testID="search-failed">
            <AgText variant="error" accessibilityRole="alert" style={{ flex: 1 }}>{t('d3SearchFailed')}</AgText>
            <Button variant="text" label={t('dxRetry')} onPress={() => setRetry((n) => n + 1)} testID="search-retry" />
          </View>
        ) : showStale && !loading ? (
          // The previous answer, while the one for the new words loads.
          <View style={{ opacity: 0.6 }} accessibilityState={{ busy: true }} testID="search-stale">{resultsOf(results)}</View>
        ) : loading || smartPending ? (
          skeletons
        ) : results.length === 0 ? (
          <View style={{ gap: 16 }} testID="category-empty">
            {!searching && filtering ? (
              <Box style={styles.empty} testID="category-none-filtered">
                <AgText variant="body" color={c.inkStrong} style={styles.center}>{t('agNoneFiltered')}</AgText>
                <Button icon="close" label={t('agClearFilters')} onPress={resetFilters} testID="category-clear-filters" />
              </Box>
            ) : heardByVoice ? (
              voiceNoMatch
            ) : searching ? (
              <Box style={styles.empty}>
                <AgText variant="body" color={c.inkStrong} style={styles.center}>
                  {type ? t('categoryNoneInCategory', { category: title, query: routeTrip || q || term }) : t('d3None')}
                </AgText>
                {type && (routeTrip || q || term) ? (
                  <Button go icon="search" label={t('agSearchAll')} testID="search-all-categories"
                    onPress={() => router.push(`/category/all?q=${encodeURIComponent(routeTrip || q || term)}` as never)} />
                ) : null}
              </Box>
            ) : (
              // "No listings here yet", and a way to list yourself.
              <Box style={styles.empty}>
                <AgText variant="body" color={c.inkStrong} style={styles.center}>{t('categoryEmpty')}</AgText>
                <Button go label={t('d3ListMine')} onPress={() => router.push('/provider/join' as never)} testID="category-empty-list" />
              </Box>
            )}

            {elsewhere.length > 0 ? (
              <View style={{ gap: 10 }} testID="results-elsewhere">
                <AgText variant="section" accessibilityRole="header">{t('categoryFoundElsewhere', { count: elsewhere.length, query: routeTrip || q || term })}</AgText>
                <AgText variant="small">{t('categoryFoundElsewhereNote')}</AgText>
                {elsewhere.map((item, i) => <ListRow key={item.id} it={item} alt={i % 2 === 1} query={staySearch} testID={`grid-tile-${item.id}`} />)}
              </View>
            ) : null}
          </View>
        ) : noExact ? (
          <View style={{ gap: 16 }} testID="search-no-exact">
            {heardByVoice ? voiceNoMatch : (
              <Box style={styles.empty}><AgText variant="body" color={c.inkStrong} style={styles.center}>{t('d3None')}</AgText></Box>
            )}
            <AgText variant="section" accessibilityRole="header">{t('d3NoExactOther', { kind: otherKind })}</AgText>
            {resultsOf(results)}
          </View>
        ) : (
          resultsOf(results)
        )}

        {/* Also when the filters match nothing loaded so far: a later page may match. */}
        {!loading && !smartPending && moreFrom != null && (results.length > 0 || filtering) ? (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Button label={t('d3LoadMore')} onPress={() => void more()} disabled={loadingMore} center
              icon={loadingMore ? <ActivityIndicator size="small" color={c.r} /> : undefined} testID="category-more" />
            {moreErr ? <AgText variant="error" accessibilityRole="alert">{moreErr}</AgText> : null}
          </View>
        ) : null}

        {type === 'spot' ? <SuggestPlace /> : null}
      </Body>
    </Screen>
  );
}

/**
 * Find a ride (the website's RideSearch, prototype ridesearch.js): where from, where to and the day;
 * the list then puts the drivers who cover that route first, and only those free that day.
 */
/** Persons a ride is for: 1 to 20 (a bigger group is matched to the bigger vehicles). */
const PEOPLE = Array.from({ length: 20 }, (_, i) => i + 1);

function RideSearch({ from, to, date, today, people, onSearch, onClear }: {
  from: string; to: string; date: string; today: string; people: number;
  onSearch: (from: string, to: string, date: string, people: number) => void; onClear: () => void;
}) {
  const { t } = useI18n();
  const [f, setF] = useState(from);
  const [tt, setTt] = useState(to);
  const [d, setD] = useState(date || today);
  const [n, setN] = useState(people || 1);
  const [err, setErr] = useState('');
  const [focus, setFocus] = useState<'' | 'from' | 'to'>('');
  const [picking, setPicking] = useState(false);
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  useEffect(() => { setF(from); setTt(to); }, [from, to]);
  useEffect(() => { if (date) setD(date); }, [date]);
  useEffect(() => { setN(people || 1); }, [people]);
  const submit = () => {
    if (!f.trim() || !tt.trim()) { setErr(t('agRsNeed')); return; }
    setErr('');
    setFocus('');
    onSearch(f.trim(), tt.trim(), d && d >= today ? d : '', n);
  };
  // The places offered as you type (the website's datalist); anything else can be typed too.
  const typed = (focus === 'from' ? f : tt).trim().toLowerCase();
  const offers = focus ? RIDE_PLACES.filter((p) => !typed || (p.toLowerCase().includes(typed) && p.toLowerCase() !== typed)).slice(0, 8) : [];

  return (
    // Just the trip: From, To, then the date and persons side by side, and Search.
    <Box tone="blush" testID="ride-search">
      {/* One pill each, its name inside: From, To, the journey date, persons, then Search. */}
      <TextField leading="pin" value={f} onChangeText={setF} onFocus={() => setFocus('from')} placeholder={t('agRsFrom')} accessibilityLabel={t('agRsFrom')}
        returnKeyType="next" testID="ride-from" />
      {focus === 'from' && offers.length ? <Chips scroll>{offers.map((p) => <Chip key={p} label={p} onPress={() => { setF(p); setFocus(''); }} />)}</Chips> : null}
      <TextField leading="pin" value={tt} onChangeText={setTt} onFocus={() => setFocus('to')} placeholder={t('agRsTo')} accessibilityLabel={t('agRsTo')}
        returnKeyType="search" onSubmitEditing={submit} testID="ride-to" error={err || undefined} />
      {focus === 'to' && offers.length ? <Chips scroll>{offers.map((p) => <Chip key={p} label={p} onPress={() => { setTt(p); setFocus(''); }} />)}</Chips> : null}
      {/* The journey date and persons side by side; the date pill names itself in a small line. */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Press accessibilityRole="button" accessibilityLabel={`${t('d3JourneyDate')}: ${formatDay(d)}`} onPress={() => setPicking((v) => !v)}
          style={[styles.dateTile, { flex: 1, minWidth: 0, borderColor: picking ? c.r : c.outline, backgroundColor: c.surface }]} testID="ride-date">
          <Icon name="t_trip" size={18} color={c.r} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <AgText variant="hint" numberOfLines={1} style={{ fontSize: 11, lineHeight: 14 }}>{t('d3JourneyDate')}</AgText>
            <AgText variant="input" numberOfLines={1}>{formatDay(d)}</AgText>
          </View>
        </Press>
        <View style={{ flex: 1, minWidth: 0 }}>
          <SelectField value={String(n)} onChange={(v) => v && setN(Number(v))} inlineLabel={t('rsPersons')}
            options={PEOPLE.map((p) => ({ value: String(p), label: String(p) }))} testID="ride-people" />
        </View>
      </View>
      {picking ? (
        <View style={[styles.datePicker, { borderColor: c.warmline, backgroundColor: c.surface }]} testID="ride-date-picker">
          <DateRangePicker checkIn={d} checkOut={d} months={1} single
            onChange={({ checkIn }) => { if (checkIn >= today) setD(checkIn); setPicking(false); }} />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Button variant="primary" icon="search" label={t('agRsGo')} onPress={submit} testID="ride-go" />
        {from || to ? <Button variant="text" label={t('agClear')} onPress={onClear} testID="ride-clear" /> : null}
      </View>
    </Box>
  );
}

const makeStyles = (_: Ag) => StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  empty: { alignItems: 'center', gap: 10 },
  center: { textAlign: 'center' },
  dateTile: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1 },
  datePicker: { padding: 12, borderRadius: 22, borderWidth: 1 },
});
