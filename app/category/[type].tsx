import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, ArrowUpRight, MapPin, Mountains } from 'phosphor-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { ListingDTO } from '@/api/types';
import { Body, Photo, PrimaryButton, Screen, ScreenHeader, SecondaryButton, Txt } from '@/components';
import { openLegal } from '@/lib/legal';
import {
  ALL_LOCATIONS,
  CategoryFilters,
  emptyFilters,
  GridTile,
  type CategoryFilterState,
} from '@/components/category';
import { useListings } from '@/data/useListings';
import { listListings } from '@/api/endpoints';
import { useI18n, type StringKey } from '@/i18n';
import { findMeRoughly } from '@/location/live';
import { distanceTo, kmLabel } from '@/lib/nearPlaces';
import { reopenCategorySheetAfterBack } from '@/state/categorySheet';
import { colors, gutter, radius, useLayout } from '@/theme';
import { isApiEnabled } from '@/api/client';
import { searchListings, type SearchInterpretation } from '@/api/endpoints';
import { describeSearch } from '@/lib/searchText';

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

const TITLE: Record<string, StringKey> = {
  homestay: 'navHomestays',
  spot: 'navSpots',
  driver: 'navDrivers',
  shop: 'navShops',
  cafe: 'navCafes',
  event: 'navEvents',
  biodiversity: 'navBiodiversity',
};

/**
 * A line or two at the top of each category saying what is in it. Plain descriptions of the
 * region only: nothing here claims anything about a particular listing, host or driver, since
 * none of it is checked against the listings below.
 */
const CATEGORY_INTRO: Record<string, { line: string; note: string }> = {
  homestay: {
    line: 'Rooms in family homes across the hills, often with home-cooked meals.',
    note: 'October to May usually brings the clearest mountain views.',
  },
  spot: {
    line: 'Viewpoints, monasteries, tea estates and lakes around Darjeeling.',
    note: 'Go early: the mountains are usually clearest before the midday cloud.',
  },
  driver: {
    line: 'Local drivers for sightseeing, station and airport runs, and longer trips.',
    note: 'Agree the fare and the stops with the driver before you set off.',
  },
  cafe: {
    line: 'Tea rooms, bakeries and small kitchens in town and along the ridge.',
    note: 'Many close early in the evening, so check hours before you go.',
  },
  shop: {
    line: 'Tea, woollens and local crafts from the people who make or sell them.',
    note: 'For tea, look for the Darjeeling GI logo on the pack.',
  },
  biodiversity: {
    line: 'Forests, birds and wildlife around Singalila, Senchal and beyond.',
    note: 'Rhododendrons flower from March to May.',
  },
  event: {
    line: 'Festivals, fairs and gatherings through the year.',
    note: 'Dates move from year to year, so confirm before you plan around one.',
  },
};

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

  const { items, loading } = useListings(isAll ? '' : type, { limit: 60 });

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
      searchListings({ q: term, type: isAll ? undefined : type, signal: controller.signal })
        .then((r) => setSmart({ q: term, ...r }))
        .catch(() => {});
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters.search, isAll, type]);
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

  const results = useMemo(() => {
    let list = [...items];

    if (type === 'driver' && (tripFrom || params.to)) {
      const ends = [tripFrom, params.to].filter(Boolean).map((s) => String(s).toLowerCase());
      list = list.filter((it) => {
        const hay = `${JSON.stringify(it.extras ?? {})} ${it.title} ${it.location}`.toLowerCase();
        return ends.every((end) => hay.includes(end));
      });
    }

    const term = filters.search.trim();
    const needle = term.toLowerCase();
    if (term && smart?.q === term) {
      // Server order is best match first; a driver trip still narrows it to the route.
      const ids = new Set(list.map((it) => it.id));
      list = type === 'driver' && (tripFrom || params.to) ? smart.items.filter((it) => ids.has(it.id)) : [...smart.items];
    } else if (needle) {
      list = list.filter(
        (it) =>
          it.title?.toLowerCase().includes(needle) ||
          it.description?.toLowerCase().includes(needle) ||
          it.location?.toLowerCase().includes(needle),
      );
    }

    if (filters.location !== ALL_LOCATIONS) {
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

    // Near me: nearest first, then only within the chosen km; the distance leads the place line.
    if (near) {
      list = list
        // A map pin when there is one, otherwise the place the listing names (drivers, guides).
        .map((it) => ({ it, d: distanceTo(near, it) }))
        .filter(({ d }) => radiusKm === null || (d !== null && d.km <= radiusKm))
        .sort((a, b) => (a.d?.km ?? 1e9) - (b.d?.km ?? 1e9))
        .map(({ it, d }) => (d === null ? it : { ...it, location: `${kmLabel(d)} · ${it.location}` }));
    }

    return list;
  }, [items, type, tripFrom, params.to, filters, service, near, radiusKm, smart]);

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
  const title = routeTrip || (isAll ? t('categoryAllListings') : t(TITLE[type] ?? 'navAllListings'));
  const intro = CATEGORY_INTRO[type];
  const offbeatFirst = params.section === 'offbeat';

  const offbeatCardW = Math.min(220, Math.max(190, Math.round((width - gutter * 2) * 0.65)));
  const offbeatCardH = Math.round((offbeatCardW * 5) / 4);

  const offbeat =
    type === 'spot' ? (
      <View style={styles.offbeat}>
        <View style={styles.offbeatHead}>
          <Txt font="displayBlack" size={18} color={colors.ink}>
            Offbeat
          </Txt>
          <Txt size={12.5} color={colors.inkSoft} style={{ marginTop: 2 }}>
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
                  <MapPin size={10} color="#FFFFFF" weight="fill" />
                  <Txt font="bodyBold" size={9.5} color="#FFFFFF" style={{ letterSpacing: 0.8 }}>
                    {place.tag.toUpperCase()}
                  </Txt>
                </View>
                <View style={styles.offbeatArrowCircle}>
                  <ArrowUpRight size={13} color="#FFFFFF" weight="bold" />
                </View>
              </View>
              <View style={styles.offbeatCaption}>
                <Txt font="displayBlack" size={17} lineHeight={21} color="#FFFFFF" numberOfLines={1}>
                  {place.name}
                </Txt>
                <Txt size={11} lineHeight={15} color="rgba(255,255,255,0.88)" numberOfLines={2} style={{ marginTop: 2 }}>
                  {place.line}
                </Txt>
                <View style={styles.offbeatExplorePill}>
                  <Mountains size={12} color={colors.pine} weight="fill" />
                  <Txt font="bodyBold" size={11.5} color={colors.pine}>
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
      <ScreenHeader title={title} onBack={goBack} />
      <Body contentContainerStyle={{ paddingTop: 4 }}>
        {intro && !routeTrip ? (
          <View style={styles.intro}>
            <Txt font="bodySemi" size={14} lineHeight={20} color={colors.ink}>
              {intro.line}
            </Txt>
            <Txt size={12.5} lineHeight={18} color={colors.textMuted} style={{ marginTop: 4 }}>
              {intro.note}
            </Txt>
          </View>
        ) : null}

        {offbeatFirst ? offbeat : null}

        {services.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -gutter, marginBottom: 14 }}
            contentContainerStyle={styles.services}
          >
            {[{ key: 'all', label: 'All drivers', count: items.length }, ...services].map((g) => {
              const on = service === g.key;
              return (
                <Pressable
                  key={g.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => setService(g.key)}
                  style={[styles.service, on ? styles.serviceOn : styles.serviceOff]}
                >
                  <Txt font="bodyBold" size={13} color={on ? colors.pine : colors.inkSoft}>
                    {g.label}
                  </Txt>
                  <Txt font="displayBlack" size={11} color={on ? 'rgba(44,94,59,0.65)' : colors.textFaint}>
                    {g.count}
                  </Txt>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -gutter, marginBottom: 12 }}
          contentContainerStyle={styles.services}
          testID="near-me"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !!near, busy: locating }}
            onPress={locating ? undefined : toggleNear}
            style={[styles.service, near ? styles.serviceOn : styles.serviceOff]}
            testID="near-me-toggle"
          >
            <MapPin size={13} color={near ? colors.pine : colors.inkSoft} weight="bold" />
            <Txt font="bodyBold" size={13} color={near ? colors.pine : colors.inkSoft}>
              {locating ? 'Finding you…' : near ? 'Near me · on' : 'Near me'}
            </Txt>
          </Pressable>
          {near
            ? [null, 5, 10, 25].map((km) => {
                const on = radiusKm === km;
                return (
                  <Pressable
                    key={String(km)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => setRadiusKm(km)}
                    style={[styles.service, on ? styles.serviceOn : styles.serviceOff]}
                    testID={`near-${km ?? 'any'}`}
                  >
                    <Txt font="bodyBold" size={13} color={on ? colors.pine : colors.inkSoft}>
                      {km ? `Within ${km} km` : 'Any distance'}
                    </Txt>
                  </Pressable>
                );
              })
            : null}
        </ScrollView>
        {nearError ? (
          <Txt size={12} color={colors.danger} style={{ marginBottom: 10 }}>{nearError}</Txt>
        ) : null}

        <Txt size={13} color={colors.inkSoft} style={{ marginBottom: smart?.search ? 6 : 14 }}>
          {/* On Tourism spots the offbeat rail sits above the list, so say what the number counts. */}
          {loading
            ? t('categoryLoading')
            : type === 'spot' && !filters.search.trim()
              ? results.length === 1
                ? t('categorySpotListed')
                : t('categorySpotsListed', { count: results.length })
              : t('categoryResults', { count: results.length })}
        </Txt>
        {smart?.search && smart.q === filters.search.trim() ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 14 }} testID="search-understood">
            {describeSearch(smart.search, isAll ? undefined : type).length ? (
              <Txt size={12} font="bodyBold" color={colors.pine}>
                {describeSearch(smart.search, isAll ? undefined : type).join(' \u00b7 ')}
              </Txt>
            ) : null}
            {smart.search.corrected ? (
              <Pressable onPress={() => setFilters((f) => ({ ...f, search: smart.search!.corrected as string }))} testID="search-did-you-mean">
                <Txt size={12} color={colors.inkSoft}>
                  Did you mean <Txt size={12} font="bodyBold" color={colors.danger}>{smart.search.corrected}</Txt>
                </Txt>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <CategoryFilters type={type} value={filters} onChange={setFilters} />

        {!loading && results.length === 0 ? (
          <>
            <View style={styles.empty}>
              <Txt color={colors.inkSoft} center>
                {fallbackTerm
                  ? t('categoryNoneInCategory', { category: title, query: fallbackTerm })
                  : t('categoryEmpty')}
              </Txt>
              {/* An empty category (no guides live yet, say) is not a dead end (website: Category.tsx). */}
              {!fallbackTerm ? (
                <View style={{ marginTop: 16, gap: 10, alignSelf: 'stretch' }}>
                  <PrimaryButton label={t('categoryEmptyAsk')} onPress={() => void openLegal('contact', t('legalOpenFailed'))} />
                  {HOST_TYPES.has(type) ? (
                    <SecondaryButton label={t('categoryEmptyList')} onPress={() => router.push('/provider/join')} />
                  ) : null}
                </View>
              ) : null}
            </View>

            {elsewhere.length > 0 ? (
              <View style={styles.elsewhere}>
                <Txt font="displayBlack" size={18} color={colors.ink}>
                  {t('categoryFoundElsewhere', { count: elsewhere.length, query: fallbackTerm })}
                </Txt>
                <Txt size={13} color={colors.inkSoft} style={{ marginTop: 3 }}>
                  {t('categoryFoundElsewhereNote')}
                </Txt>
                <View style={styles.grid}>
                  {elsewhere.map((item) => (
                    <GridTile key={item.id} item={item} width={tileW} searchParams={staySearch} />
                  ))}
                </View>
              </View>
            ) : null}
          </>
        ) : type === 'driver' ? (
          <View style={styles.driverList}>
            {results.map((item: ListingDTO) => (
              <DriverCard key={item.id} item={item} />
            ))}
          </View>
        ) : (
          <View style={styles.grid}>
            {results.map((item: ListingDTO) => (
              <GridTile key={item.id} item={item} width={tileW} searchParams={staySearch} />
            ))}
          </View>
        )}

        {offbeatFirst ? null : offbeat}
      </Body>
    </Screen>
  );
}

/** A driver as a person: face, name, where they are based, what trips they do, and their rate. */
function DriverCard({ item }: { item: ListingDTO }) {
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
        <Txt font="displayBold" size={16} color={colors.ink} numberOfLines={1}>
          {name}
        </Txt>
        {role ? (
          <Txt size={12.5} color={colors.inkSoft} numberOfLines={1} style={{ marginTop: 1 }}>
            {role}
          </Txt>
        ) : null}
        <View style={styles.driverPlace}>
          <MapPin size={11} color={colors.textMuted} />
          <Txt size={11.5} color={colors.textMuted} numberOfLines={1} style={{ flex: 1 }}>
            {item.location}
          </Txt>
        </View>
        {tags.length ? (
          <View style={styles.driverTags}>
            {tags.map((tag) => (
              <View key={tag} style={styles.driverTag}>
                <Txt size={10.5} color={colors.pine}>
                  {tag.replace(/-/g, ' ')}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <View style={styles.driverSide}>
        {item.price > 0 ? (
          <Txt font="displayBlack" size={15} color={colors.ink}>
            ₹{item.price.toLocaleString('en-IN')}
            <Txt size={10.5} color={colors.textFaint}>
              {t('perDay')}
            </Txt>
          </Txt>
        ) : (
          <Txt font="bodyBold" size={12} color={colors.textMuted}>
            {t('priceOnRequest')}
          </Txt>
        )}
        <View style={styles.driverGo}>
          <ArrowRight size={14} color={colors.cream} weight="bold" />
        </View>
        <Txt size={10.5} color={colors.textMuted}>
          {t('viewDetails')}
        </Txt>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  intro: {
    backgroundColor: colors.mist,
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
  },
  serviceOn: { backgroundColor: 'rgba(44,94,59,0.12)', borderColor: 'rgba(44,94,59,0.35)' },
  serviceOff: { backgroundColor: colors.surface, borderColor: colors.line },

  driverList: { gap: 12, paddingTop: 18 },
  driver: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
  },
  driverPlace: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  driverTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 7 },
  driverTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.mist,
  },
  driverSide: { alignItems: 'flex-end', gap: 6 },
  driverGo: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
  },

  offbeat: { paddingTop: 22, paddingBottom: 8 },
  offbeatHead: { marginBottom: 12 },
  offbeatRail: { gap: 12, paddingHorizontal: gutter, paddingBottom: 6 },
  offbeatCard: {
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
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
    backgroundColor: '#FFFFFF',
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 18 },
  empty: {
    marginTop: 18,
    padding: 32,
    borderRadius: 16,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
  },
  elsewhere: { paddingTop: 28 },
});
