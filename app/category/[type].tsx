import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, ArrowUpRight, MapPin, Mountains } from 'phosphor-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { type Ag, AgText, Box, Button, Chip, Chips, Grid, ListRow, PageHead, SpotCard, StayCard, TextField, useAg, useAgStyles } from '@/ag';
import type { ListingDTO } from '@/api/types';
import { Body, Photo, PrimaryButton, Screen, ScreenHeader, SecondaryButton, Txt } from '@/components';
import { openLegal } from '@/lib/legal';
import {
  ALL_LOCATIONS,
  CategoryFilters,
  emptyFilters,
  hasActiveFilters,
  type CategoryFilterState,
} from '@/components/category';
import { useListings } from '@/data/useListings';
import { listListings } from '@/api/endpoints';
import { useI18n, type StringKey } from '@/i18n';
import { findMeRoughly } from '@/location/live';
import { distanceTo, kmLabel, placeFor, roadKm } from '@/lib/nearPlaces';
import { reopenCategorySheetAfterBack } from '@/state/categorySheet';
import { gutter, radius, useLayout, touch } from '@/theme';
import { isApiEnabled } from '@/api/client';
import { searchListings, type RideQuery, type SearchInterpretation } from '@/api/endpoints';
import { describeSearch } from '@/lib/searchText';
import { normalizeRoutes, tripMatch, type TripMatch } from '@/lib/routeFares';

/**
 * The site's category page (frontend/src/pages/Category.tsx) — one screen
 * behind all seven category tiles and the browse-all card.
 *
 * It replaces the app's separate Stays, Rides, Nature, Culture and Eat screens.
 * The site has no such split: every type is this page with a different `type`,
 * and Nature and Culture were app-only groupings with no counterpart at all.
 * Booking a driver is unaffected — that lives on the listing screen, which
 * treats drivers as bookable and already gates on the pass and on sign-in.
 */

/** Each category's title and the eyebrow over it, as the website's Category HEAD (and Home's tiles). */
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
const SPOT_TYPES = new Set(['spot', 'biodiversity']);
const BOOKABLE = new Set(['homestay', 'driver', 'guide']);

/**
 * Drivers grouped by the kind of trip they offer, read from their listing tags. A driver can sit
 * in more than one group. A group with nobody in it is not offered.
 */
const DRIVER_SERVICES: { key: string; label: string; match: string[] }[] = [
  { key: 'sightseeing', label: 'Sightseeing', match: ['sightseeing', 'full-day', 'tour', 'local'] },
  { key: 'transfer', label: 'Airport & station', match: ['transfer', 'airport', 'njp', 'station', 'bagdogra'] },
  { key: 'long', label: 'Groups & long trips', match: ['group', 'long-distance', 'outstation', 'suv'] },
];

function driverServes(item: ListingDTO, match: string[]): boolean {
  const tags = (item.tags ?? []).map((tag) => tag.toLowerCase());
  return match.some((m) => tags.includes(m));
}

/**
 * The offbeat section on the Spots page: quieter villages a day trip or a night away from town.
 * Tapping one searches every listing for that place, so it shows the stays, drivers and spots
 * there are rather than a page about the place.
 */
const OFFBEAT_PLACES: { name: string; line: string; tag: string; image: string }[] = [
  {
    name: 'Lamahatta',
    line: 'Pine forest park with a small lake at the top',
    tag: 'Pine Forest',
    image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&q=80',
  },
  {
    name: 'Takdah',
    line: 'Old cantonment village with an orchid centre',
    tag: 'Heritage Village',
    image: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=800&q=80',
  },
  {
    name: 'Sittong',
    line: 'Orange orchards, best in the winter harvest',
    tag: 'Orange Valley',
    image: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800&q=80',
  },
  {
    name: 'Chatakpur',
    line: 'Eco-village inside Senchal Wildlife Sanctuary',
    tag: 'Eco Sanctuary',
    image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800&q=80',
  },
  {
    name: 'Tinchuley',
    line: 'Village viewpoints over the Teesta valley',
    tag: 'Teesta Views',
    image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&q=80',
  },
  {
    name: 'Mungpoo',
    line: 'Cinchona plantations and the Tagore house',
    tag: 'Cinchona & Tagore',
    image: 'https://images.unsplash.com/photo-1584395631446-e41b0fc3f68d?w=800&q=80',
  },
  {
    name: 'Lepchajagat',
    line: 'Forest hamlet on the road to Sukhiapokhri',
    tag: 'Quiet Hamlet',
    image: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=800&q=80',
  },
];

/** Categories a business can list itself in (the rest are curated by our team). */
const HOST_TYPES = new Set<string>(['homestay', 'driver', 'guide', 'cafe', 'shop']);

export default function CategoryScreen() {
  const styles = useAgStyles(makeStyles);
  const { t } = useI18n();
  const { width } = useLayout();
  const params = useLocalSearchParams<{
    type: string;
    q?: string;
    dest?: string;
    in?: string;
    out?: string;
    adults?: string;
    children?: string;
    rooms?: string;
    from?: string;
    to?: string;
    cab?: string;
    /** `offbeat` puts the Spots page's offbeat section first. */
    section?: string;
  }>();
  // The sheet tags its links `from=categories`, but `from` is also the driver search's start
  // point, so the tag is told apart by its value.
  const fromSheet = params.from === 'categories';
  const tripFrom = fromSheet ? undefined : params.from;

  const type = String(params.type ?? 'all');
  const isAll = type === 'all';

  const [filters, setFilters] = useState<CategoryFilterState>(() => ({
    ...emptyFilters,
    // The hero widget and the fare card both arrive with something already
    // asked for, so the screen opens showing it rather than ignoring it.
    search: params.q ?? params.dest ?? '',
    cab: params.cab ?? 'all',
  }));
  const [elsewhere, setElsewhere] = useState<ListingDTO[]>([]);
  const [service, setService] = useState('all');
  // Board: "Filter > by proximity & by price". Where the traveller is, and how far they will go.
  const [near, setNear] = useState<{ lat: number; lng: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [nearError, setNearError] = useState<string | null>(null);
  const toggleNear = () => {
    if (near) {
      setNear(null);
      setRadiusKm(null);
      return;
    }
    setLocating(true);
    setNearError(null);
    findMeRoughly()
      .then(setNear)
      .catch((err: Error) => setNearError(err.message))
      .finally(() => setLocating(false));
  };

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

  // Drivers: the trip, the place filter and Near me go to the server (lib/driverMatch.ts), which
  // weighs every driver and sends how each fits (`trip_match`) and how far it works (`distance_km`).
  const isRide = type === 'driver';
  const ride: RideQuery | undefined = isRide ? {
    from: tripFrom ? String(tripFrom) : undefined,
    to: params.to ? String(params.to) : undefined,
    place: filters.location !== ALL_LOCATIONS ? filters.location : undefined,
    near,
    within: radiusKm,
  } : undefined;
  const rideKey = JSON.stringify(ride ?? null);
  const { items, loading } = useListings(isAll ? '' : type, { limit: 60, ride });

  // Smart search (server lib/search.ts): intent, budget, local spellings and typos, best match
  // first. Asked a moment after typing stops; until it answers, the plain match below shows.
  const [smart, setSmart] = useState<{ q: string; items: ListingDTO[]; search: SearchInterpretation | null } | null>(null);
  useEffect(() => {
    const term = filters.search.trim();
    if (!term || !isApiEnabled()) {
      setSmart(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchListings({ q: term, type: isAll ? undefined : type, ride, signal: controller.signal })
        .then((r) => setSmart({ q: term, ...r }))
        .catch(() => {});
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the ride search by value
  }, [filters.search, isAll, type, rideKey]);
  // Preserve the guest's original stay search when moving from results to a homestay. Without
  // this, the detail screen regenerated default dates and appeared to ignore the calendar.
  const staySearch = useMemo(() => {
    const search = new URLSearchParams();
    for (const key of ['dest', 'in', 'out', 'adults', 'children', 'rooms'] as const) {
      const value = params[key];
      if (typeof value === 'string' && value) search.set(key, value);
    }
    return search.toString();
  }, [params]);

  // Offbeat villages are spots an admin has tagged `offbeat`, so the rail changes without a
  // release. The built-in list stands in until there is at least one such spot.
  const offbeatPlaces = useMemo(() => {
    if (type !== 'spot') return OFFBEAT_PLACES;
    const fromServer = items
      .filter((i) => (i.tags ?? []).some((tag) => tag.toLowerCase() === 'offbeat'))
      .map((i) => ({
        name: i.title,
        line: (i.description || '').split('. ')[0].slice(0, 90),
        tag: (i.tags ?? []).find((tag) => tag.toLowerCase() !== 'offbeat') ?? 'Offbeat',
        image: i.image,
      }));
    return fromServer.length ? fromServer : OFFBEAT_PLACES;
  }, [items, type]);

  /**
   * A driver search asks for a journey rather than a place. The site narrows on
   * the route here rather than in the query, because a driver's routes live in
   * `extras` and the API cannot filter on them.
   */
  const routeTrip = [tripFrom?.trim(), params.to?.trim()].filter(Boolean).join(' → ');
  // The server's answer when it gave one; the routes read here otherwise (an older server).
  const tripOf = (it: ListingDTO): string => it.trip_match
    ?? ({ covers: 'covers', unlisted: 'unlisted', no: 'other' } as Record<TripMatch, string>)[tripMatch(normalizeRoutes(it.extras?.routes), String(tripFrom ?? ''), String(params.to ?? ''))];
  const MATCH_RANK: Record<string, number> = { covers: 0, serves: 1, unlisted: 2, other: 3 };
  // Where a driver's distance is measured from: the traveller, else the pickup, else the place.
  const rideRef = useMemo(() => near ?? placeFor(tripFrom) ?? placeFor(params.to) ?? placeFor(filters.location !== ALL_LOCATIONS ? filters.location : ''),
    [near, tripFrom, params.to, filters.location]);

  const results = useMemo(() => {
    let list = [...items];

    // Same rule as the website (src/lib/routeFares.ts): drivers whose routes cover the trip first,
    // then every other driver under "may also do this trip" (sorted below), never an empty page.

    const term = filters.search.trim();
    const needle = term.toLowerCase();
    if (term && smart?.q === term) {
      // Server order is best match first (for drivers, grouped by how they fit the trip).
      list = [...smart.items];
    } else if (needle) {
      list = list.filter(
        (it) =>
          it.title?.toLowerCase().includes(needle) ||
          it.description?.toLowerCase().includes(needle) ||
          it.location?.toLowerCase().includes(needle),
      );
    }

    // Drivers: the server already kept only those who work at the place (base, areas or routes).
    if (!isRide && filters.location !== ALL_LOCATIONS) {
      const loc = filters.location.toLowerCase();
      list = list.filter((it) => it.location?.toLowerCase().includes(loc));
    }

    if (filters.maxPrice !== undefined && filters.maxPrice > 0) {
      list = list.filter((it) => it.price > 0 && it.price <= filters.maxPrice!);
    }

    if (filters.cab !== 'all') {
      list = list.filter((it) => {
        const hay = `${it.title ?? ''} ${JSON.stringify(it.extras ?? {})}`.toLowerCase();
        if (filters.cab === 'hatchback') {
          return ['dzire', 'hatchback', 'sedan'].some((k) => hay.includes(k));
        }
        return ['innova', 'bolero', 'suv'].some((k) => hay.includes(k));
      });
    }

    if (filters.entry !== 'all') {
      list = list.filter((it) => {
        const fee = String(it.extras?.entry_fee ?? '').toLowerCase();
        const free = it.price === 0 || fee.includes('free') || fee.includes('nil');
        return filters.entry === 'free' ? free : !free;
      });
    }

    if (filters.sort === 'price_asc') list.sort((a, b) => a.price - b.price);
    else if (filters.sort === 'price_desc') list.sort((a, b) => b.price - a.price);
    else if (filters.sort === 'name_asc') list.sort((a, b) => a.title.localeCompare(b.title));

    if (type === 'driver' && service !== 'all') {
      const group = DRIVER_SERVICES.find((g) => g.key === service);
      if (group) list = list.filter((it) => driverServes(it, group.match));
    }

    // A trip search lists the drivers who cover it first, then those who work at the pickup, then
    // the rest, each group in the chosen order.
    if (isRide && (tripFrom || params.to)) {
      list = list.map((it, i) => ({ it, i }))
        .sort((a, b) => (MATCH_RANK[tripOf(a.it)] ?? 3) - (MATCH_RANK[tripOf(b.it)] ?? 3) || a.i - b.i)
        .map(({ it }) => it);
    }

    // Drivers: filtered and ordered by the server; its straight-line km becomes a road estimate.
    if (isRide && rideRef) {
      list = list.map((it) => (it.distance_km != null
        ? { ...it, location: `${kmLabel({ km: roadKm(Number(it.distance_km), rideRef, placeFor(it.location)), approx: true })} · ${it.location}` }
        : it));
    } else if (near) {
    // Near me: nearest first, then only within the chosen km; the distance leads the place line.
      list = list
        // A map pin when there is one, otherwise the place the listing names (drivers, guides).
        .map((it) => ({ it, d: distanceTo(near, it) }))
        .filter(({ d }) => radiusKm === null || (d !== null && d.km <= radiusKm))
        .sort((a, b) => (a.d?.km ?? 1e9) - (b.d?.km ?? 1e9))
        .map(({ it, d }) => (d === null ? it : { ...it, location: `${kmLabel(d)} · ${it.location}` }));
    }

    return list;
  }, [items, type, tripFrom, params.to, filters, service, near, radiusKm, smart, rideRef]);

  // Only the groups that have someone in them, counted before the service filter itself applies.
  const services = useMemo(
    () =>
      type === 'driver'
        ? DRIVER_SERVICES.map((g) => ({ ...g, count: items.filter((it) => driverServes(it, g.match)).length })).filter(
            (g) => g.count > 0,
          )
        : [],
    [items, type],
  );

  // A scoped search with no result should not pretend that the app has no
  // answer at all. Match the site by offering a small set of results from the
  // other categories, but only after the scoped result is known to be empty.
  // This deliberately uses the API directly instead of a second `useListings`
  // call so a normal category visit never starts an unnecessary all-listings
  // request.
  const fallbackTerm = (filters.search || params.to || tripFrom || '').trim();
  useEffect(() => {
    if (loading || isAll || results.length > 0 || !fallbackTerm) {
      setElsewhere([]);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    listListings({ q: fallbackTerm, limit: 12, signal: controller.signal })
      .then((matches) => {
        if (!cancelled) setElsewhere(matches.filter((item) => item.type !== type));
      })
      .catch(() => {
        if (!cancelled) setElsewhere([]);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [fallbackTerm, isAll, loading, results.length, type]);

  const tileW = Math.floor((width - gutter * 2 - 12) / 2);
  const { c } = useAg();
  // Filters on (beyond the search words): an empty list then offers to clear them.
  const filtering = hasActiveFilters({ ...filters, search: '' }) || !!near;
  // A driver opened from a route search carries where from and where to, so booking starts filled.
  const rideQuery = useMemo(() => {
    const q = new URLSearchParams();
    if (tripFrom) q.set('from', String(tripFrom));
    if (params.to) q.set('to', String(params.to));
    if (params.in) q.set('in', String(params.in));
    return q.toString();
  }, [tripFrom, params.to, params.in]);
  const title = routeTrip || (isAll ? t('categoryAllListings') : t(TITLE[type] ?? 'navAllListings'));
  const offbeatFirst = params.section === 'offbeat';

  const offbeatCardW = Math.min(220, Math.max(190, Math.round((width - gutter * 2) * 0.65)));
  const offbeatCardH = Math.round((offbeatCardW * 5) / 4);

  const offbeat =
    type === 'spot' ? (
      <View style={styles.offbeat}>
        <View style={styles.offbeatHead}>
          <Txt font="displayBlack" size={18} color={c.inkStrong}>
            Offbeat
          </Txt>
          <Txt size={12.5} color={c.ink7} style={{ marginTop: 2 }}>
            Quieter villages a day trip or a night away from town
          </Txt>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -gutter }}
          contentContainerStyle={styles.offbeatRail}
        >
          {offbeatPlaces.map((place) => (
            <Pressable
              key={place.name}
              accessibilityRole="button"
              accessibilityLabel={`${place.name}: ${place.line}`}
              onPress={() => router.push(`/category/all?q=${encodeURIComponent(place.name)}` as never)}
              style={({ pressed }) => [
                styles.offbeatCard,
                { width: offbeatCardW, height: offbeatCardH },
                pressed && styles.offbeatPressed,
              ]}
            >
              <Photo uri={place.image} label={place.name} height={offbeatCardH} width="100%" />
              <LinearGradient
                colors={['rgba(0,0,0,0.4)', 'transparent', 'rgba(0,0,0,0.85)']}
                style={StyleSheet.absoluteFill as never}
              />
              <View style={styles.offbeatTop}>
                <View style={styles.offbeatPill}>
                  <MapPin size={10} color="#FFFFFF" /* on the photo */ weight="fill" />
                  <Txt font="bodyBold" size={9.5} color="#FFFFFF" /* on the photo */ style={{ letterSpacing: 0.8 }}>
                    {place.tag.toUpperCase()}
                  </Txt>
                </View>
                <View style={styles.offbeatArrowCircle}>
                  <ArrowUpRight size={13} color="#FFFFFF" /* on the photo */ weight="bold" />
                </View>
              </View>
              <View style={styles.offbeatCaption}>
                <Txt font="displayBlack" size={17} lineHeight={21} color="#FFFFFF" /* on the photo */ numberOfLines={1}>
                  {place.name}
                </Txt>
                <Txt size={11} lineHeight={15} color="rgba(255,255,255,0.88)" numberOfLines={2} style={{ marginTop: 2 }}>
                  {place.line}
                </Txt>
                <View style={styles.offbeatExplorePill}>
                  <Mountains size={12} color={c.r} weight="fill" />
                  <Txt font="bodyBold" size={11.5} color={c.r}>
                    {t('ctaExplore')}
                  </Txt>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    ) : null;

  return (
    <Screen>
      <ScreenHeader onBack={goBack} />
      <Body padded={false} contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, gap: 12 }}>
        <PageHead eyebrow={isAll || routeTrip || !EYEBROW[type] ? t('agSearch') : t(EYEBROW[type])} title={title} />
        {/* The website's order (Category.tsx): count, search and filters, Near me, then the list. */}
        <AgText variant="small" accessibilityRole="text" testID="category-count">
          {/* On Tourism spots the offbeat rail sits above the list, so say what the number counts. */}
          {loading
            ? t('categoryLoading')
            : type === 'spot' && !filters.search.trim()
              ? results.length === 1
                ? t('categorySpotListed')
                : t('categorySpotsListed', { count: results.length })
              : t('categoryResults', { count: results.length })}
        </AgText>
        {smart?.search && smart.q === filters.search.trim() ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }} testID="search-understood">
            {describeSearch(smart.search, isAll ? undefined : type).length ? (
              <AgText variant="small" color={c.r} style={{ fontFamily: 'NotoSans_500Medium' }}>
                {describeSearch(smart.search, isAll ? undefined : type).join(' \u00b7 ')}
              </AgText>
            ) : null}
            {smart.search.corrected ? (
              <Pressable onPress={() => setFilters((f) => ({ ...f, search: smart.search!.corrected as string }))} testID="search-did-you-mean">
                <AgText variant="small">
                  {t('agDidYouMean')} <AgText variant="small" color={c.r} style={{ fontFamily: 'NotoSans_600SemiBold' }}>{smart.search.corrected}</AgText>
                </AgText>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {type === 'driver' ? (
          <RideSearch
            from={tripFrom ? String(tripFrom) : ''}
            to={params.to ? String(params.to) : ''}
            onSearch={(f, to) => router.setParams({ from: f, to })}
            onClear={() => router.setParams({ from: undefined, to: undefined })}
          />
        ) : null}

        <CategoryFilters type={type} value={filters} onChange={setFilters} />

        <Chips scroll style={undefined}>
          <Chip
            label={locating ? t('agFindingYou') : t('agMyLocation')}
            icon="locate"
            on={!!near}
            onPress={locating ? undefined : toggleNear}
            testID="near-me-toggle"
          />
          {near
            ? [null, 5, 10, 25].map((km) => (
                <Chip key={String(km)} label={km ? t('agWithinKm', { km }) : t('agAnyDistance')} on={radiusKm === km}
                  onPress={() => setRadiusKm(km)} testID={`near-${km ?? 'any'}`} />
              ))
            : null}
        </Chips>
        {nearError ? (
          <AgText variant="error">{nearError}</AgText>
        ) : null}

        {offbeatFirst ? offbeat : null}

        {/* App-only: the driver service tabs (no website equivalent). */}
        {services.length > 0 ? (
          <Chips scroll>
            {[{ key: 'all', label: t('agAllDrivers'), count: items.length }, ...services].map((g) => (
              <Chip key={g.key} label={g.label} count={g.count} on={service === g.key} onPress={() => setService(g.key)} />
            ))}
          </Chips>
        ) : null}


        {!loading && results.length === 0 ? (
          <>
            <Box style={{ alignItems: 'center' }} testID="category-empty">
              <AgText variant="body" color={c.inkStrong} style={{ textAlign: 'center' }}>
                {filtering && !fallbackTerm ? t('agNoneFiltered') : fallbackTerm ? t('categoryNoneInCategory', { category: title, query: fallbackTerm }) : t('categoryEmpty')}
              </AgText>
              {filtering && !fallbackTerm ? (
                <Button icon="close" label={t('agClearFilters')} onPress={() => setFilters(emptyFilters)} testID="category-clear-filters" />
              ) : fallbackTerm && !isAll ? (
                <Button go icon="search" label={t('agSearchAll')} onPress={() => router.push(`/category/all?q=${encodeURIComponent(fallbackTerm)}` as never)} testID="search-all-categories" />
              ) : null}
              {/* An empty category (no guides live yet, say) is not a dead end (website: Category.tsx). */}
              {!fallbackTerm && !filtering ? (
                <View style={{ gap: 8, alignSelf: 'stretch' }}>
                  {HOST_TYPES.has(type) ? (
                    <Button variant="primary" go block label={t('categoryEmptyList')} onPress={() => router.push('/provider/join')} testID="category-empty-list" />
                  ) : null}
                  <Button go block label={t('categoryEmptyAsk')} onPress={() => void openLegal('contact', t('legalOpenFailed'))} />
                </View>
              ) : null}
            </Box>

            {elsewhere.length > 0 ? (
              <View style={{ gap: 10, marginTop: 8 }} testID="results-elsewhere">
                <AgText variant="section" accessibilityRole="header">{t('categoryFoundElsewhere', { count: elsewhere.length, query: fallbackTerm })}</AgText>
                <AgText variant="small">{t('categoryFoundElsewhereNote')}</AgText>
                {elsewhere.map((item, i) => <ListRow key={item.id} it={item} alt={i % 2 === 1} query={staySearch} testID={`grid-tile-${item.id}`} />)}
              </View>
            ) : null}
          </>
        ) : isAll || !(STAY_TYPES.has(type) || SPOT_TYPES.has(type)) ? (
          <View style={{ gap: 10 }} testID="category-results">
            {results.map((item: ListingDTO, i: number) => (
              <ListRow key={item.id} it={item} alt={i % 2 === 1} query={staySearch} testID={`grid-tile-${item.id}`} />
            ))}
          </View>
        ) : SPOT_TYPES.has(type) ? (
          <View testID="category-results">
            <Grid items={results} n={2} gap={12} render={(item: ListingDTO) => <SpotCard it={item} testID={`grid-tile-${item.id}`} />} />
          </View>
        ) : (
          <View testID="category-results">
            {/* Same as the website: after the drivers who cover the trip, the ones who have not listed
                routes yet, under their own heading. */}
            {(routeTrip && type === 'driver'
              ? [results.filter((it) => tripOf(it) === 'covers'), results.filter((it) => tripOf(it) !== 'covers')]
              : [results, []]
            ).map((group, g) => (group.length ? (
              <View key={g} style={{ gap: 10, marginTop: g ? 16 : 0 }}>
                {g ? (
                  <View testID="trip-unlisted-heading" style={{ gap: 2 }}>
                    <AgText variant="section">{t('tripUnlistedTitle')}</AgText>
                    <AgText variant="small">{t('tripUnlistedBody')}</AgText>
                  </View>
                ) : null}
                <Grid items={group} n={2} gap={12} render={(item: ListingDTO, i) => (
                  <StayCard it={item} alt={i % 2 === 1} selfie={type === 'driver'} query={type === 'driver' ? rideQuery : staySearch}
                    ctaLabel={BOOKABLE.has(type) ? t('agReserve') : t('agView')} testID={`grid-tile-${item.id}`} />
                )} />
              </View>
            ) : null))}
          </View>
        )}

        {offbeatFirst ? null : offbeat}
      </Body>
    </Screen>
  );
}

/**
 * Find a ride (the website's RideSearch, prototype ridesearch.js): where from and where to; the list
 * then puts the drivers who cover that route first. The website's journey date is not in the app yet.
 */
function RideSearch({ from, to, onSearch, onClear }: { from: string; to: string; onSearch: (from: string, to: string) => void; onClear: () => void }) {
  const { t } = useI18n();
  const [f, setF] = useState(from);
  const [tt, setTt] = useState(to);
  const [err, setErr] = useState('');
  useEffect(() => {
    setF(from);
    setTt(to);
  }, [from, to]);
  const submit = () => {
    if (!f.trim() || !tt.trim()) {
      setErr(t('agRsNeed'));
      return;
    }
    setErr('');
    onSearch(f.trim(), tt.trim());
  };
  return (
    <Box tone="blush" testID="ride-search">
      <AgText variant="boxTitle" accessibilityRole="header">{t('agFindRide')}</AgText>
      <AgText variant="small">{t('agRsSub')}</AgText>
      <TextField label={t('agRsFrom')} value={f} onChangeText={setF} placeholder={t('agRsPlace')} returnKeyType="next" testID="ride-from" />
      <TextField label={t('agRsTo')} value={tt} onChangeText={setTt} placeholder={t('agRsPlace')} returnKeyType="search" onSubmitEditing={submit} testID="ride-to" error={err || undefined} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Button variant="primary" icon="search" label={t('agRsGo')} onPress={submit} testID="ride-go" />
        {from || to ? <Button variant="text" label={t('agClear')} onPress={onClear} testID="ride-clear" /> : null}
      </View>
    </Box>
  );
}

/** A driver as a person: face, name, where they are based, what trips they do, and their rate. */
function DriverCard({ item }: { item: ListingDTO }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const open = () => router.push(`/listing/${item.id}` as never);
  // Titles read "Name - What they do"; split them so the name leads.
  const [name, ...rest] = item.title.split(/\s+[-–—]\s+/);
  const role = rest.join(' - ');
  const tags = (item.tags ?? []).slice(0, 3);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.title}
      onPress={open}
      testID={`driver-card-${item.id}`}
      style={({ pressed }) => [styles.driver, pressed && { opacity: 0.9 }]}
    >
      <Photo uri={item.image} label={name} width={72} height={72} radius={36} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt font="displayBold" size={16} color={c.inkStrong} numberOfLines={1}>
          {name}
        </Txt>
        {role ? (
          <Txt size={12.5} color={c.ink7} numberOfLines={1} style={{ marginTop: 1 }}>
            {role}
          </Txt>
        ) : null}
        <View style={styles.driverPlace}>
          <MapPin size={11} color={c.inkMuted} />
          <Txt size={11.5} color={c.inkMuted} numberOfLines={1} style={{ flex: 1 }}>
            {item.location}
          </Txt>
        </View>
        {tags.length ? (
          <View style={styles.driverTags}>
            {tags.map((tag) => (
              <View key={tag} style={styles.driverTag}>
                <Txt size={10.5} color={c.r}>
                  {tag.replace(/-/g, ' ')}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <View style={styles.driverSide}>
        {item.price > 0 ? (
          <Txt font="displayBlack" size={15} color={c.inkStrong}>
            ₹{item.price.toLocaleString('en-IN')}
            <Txt size={10.5} color={c.inkFaint}>
              {t('perDay')}
            </Txt>
          </Txt>
        ) : (
          <Txt font="bodyBold" size={12} color={c.inkMuted}>
            {t('priceOnRequest')}
          </Txt>
        )}
        <View style={styles.driverGo}>
          <ArrowRight size={14} color={c.onR} weight="bold" />
        </View>
        <Txt size={10.5} color={c.inkMuted}>
          {t('viewDetails')}
        </Txt>
      </View>
    </Pressable>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  intro: {
    backgroundColor: c.soft,
    borderRadius: radius.card,
    padding: 14,
    marginBottom: 14,
  },

  services: { gap: 8, paddingHorizontal: gutter },
  service: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    minHeight: touch,
  },
  serviceOn: { backgroundColor: 'rgba(44,94,59,0.12)', borderColor: 'rgba(44,94,59,0.35)' },
  serviceOff: { backgroundColor: c.surface, borderColor: c.hairline },

  driverList: { gap: 12, paddingTop: 18 },
  driver: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.card,
  },
  driverPlace: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  driverTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 7 },
  driverTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: c.soft,
  },
  driverSide: { alignItems: 'flex-end', gap: 6 },
  driverGo: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: c.r,
    alignItems: 'center',
    justifyContent: 'center',
  },

  offbeat: { paddingTop: 22, paddingBottom: 8 },
  offbeatHead: { marginBottom: 12 },
  offbeatRail: { gap: 12, paddingHorizontal: gutter, paddingBottom: 6 },
  offbeatCard: {
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: c.soft,
    borderWidth: 1,
    borderColor: c.hairline,
  },
  offbeatPressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  offbeatTop: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  offbeatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  offbeatArrowCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offbeatCaption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 12,
    zIndex: 2,
  },
  offbeatExplorePill: {
    marginTop: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 18 },
  empty: {
    marginTop: 18,
    padding: 32,
    borderRadius: 16,
    backgroundColor: c.soft,
    borderWidth: 1,
    borderColor: c.hairline,
  },
  elsewhere: { paddingTop: 28 },
});
