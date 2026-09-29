import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ListingDTO } from '@/api/types';
import { Body, Screen, ScreenHeader, Txt } from '@/components';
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
import { colors, gutter, useLayout } from '@/theme';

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

const CATEGORY_PROFILES: Record<
  string,
  {
    tagline: string;
    season: string;
    tip: string;
  }
> = {
  homestay: {
    tagline: 'Warm hill hospitality, organic Nepali thalis & mountain views',
    season: 'Best: Oct - May (crisp Himalayan panoramas)',
    tip: 'Lebong & Takdah offer serene forest stays away from the crowd.',
  },
  spot: {
    tagline: 'Colonial viewpoints, tea gardens & historic Tibetan monasteries',
    season: 'Best: Autumn & Spring for Kanchenjunga visibility',
    tip: 'Tiger Hill 4:30 AM sunrise; early morning visits beat afternoon fog.',
  },
  driver: {
    tagline: 'Local hill-certified drivers with 10+ years steep ridge experience',
    season: 'Year-round transit & airport transfers',
    tip: 'Shared cabs run from Chowk Bazaar; pre-book 4x4 Bolero for offbeat villages.',
  },
  cafe: {
    tagline: 'Artisanal Darjeeling tea lounges, bakeries & cozy hideaways',
    season: 'Open year-round',
    tip: 'First Flush tea tastings on Chowrasta & terrace breakfast at Keventers.',
  },
  shop: {
    tagline: 'Estate teas, handwoven shawls & certified Himalayan crafts',
    season: 'Fresh Spring Flush (March) & Summer Flush (May-June)',
    tip: 'Visit Nehru Road & Chowrasta tea boutiques for authentic GI certifications.',
  },
  biodiversity: {
    tagline: 'Singalila flora, Red Panda sanctuaries & cloud forest walks',
    season: 'Best: March - May (rhododendrons) or Nov - Feb (clear skies)',
    tip: 'Take a licensed naturalist guide for Senchal Wildlife Sanctuary birding trails.',
  },
  event: {
    tagline: 'Tibetan Losar festivals, Darjeeling Carnival & tea celebrations',
    season: 'Peak: Oct - Feb (cultural calendar season)',
    tip: 'Monasteries host Cham mask dances in winter; check dates locally.',
  },
};

const DRIVER_FARES = [
  { route: 'Bagdogra Airport ⇄ Darjeeling', time: '3.5 hrs', fare: '₹2,800 - ₹3,500' },
  { route: 'NJP Railway Station ⇄ Darjeeling', time: '3 hrs', fare: '₹2,500 - ₹3,200' },
  { route: 'Tiger Hill 3-Point Sunrise', time: '3 hrs', fare: '₹1,800 - ₹2,200' },
  { route: 'Darjeeling 7-Point City Tour', time: 'Full Day', fare: '₹2,800 - ₹3,400' },
  { route: 'Mirik Lake & Pashupati Tour', time: '6 hrs', fare: '₹3,500 - ₹4,200' },
];

export default function CategoryScreen() {
  const { t } = useI18n();
  const { width } = useLayout();
  const params = useLocalSearchParams<{
    type: string;
    q?: string;
    from?: string;
    to?: string;
    cab?: string;
  }>();

  const type = String(params.type ?? 'all');
  const isAll = type === 'all';

  const [filters, setFilters] = useState<CategoryFilterState>(() => ({
    ...emptyFilters,
    // The hero widget and the fare card both arrive with something already
    // asked for, so the screen opens showing it rather than ignoring it.
    search: params.q ?? '',
    cab: params.cab ?? 'all',
  }));
  const [elsewhere, setElsewhere] = useState<ListingDTO[]>([]);

  const { items, loading } = useListings(isAll ? '' : type, { limit: 60 });

  /**
   * A driver search asks for a journey rather than a place. The site narrows on
   * the route here rather than in the query, because a driver's routes live in
   * `extras` and the API cannot filter on them.
   */
  const routeTrip = [params.from?.trim(), params.to?.trim()].filter(Boolean).join(' → ');

  const results = useMemo(() => {
    let list = [...items];

    if (type === 'driver' && (params.from || params.to)) {
      const ends = [params.from, params.to].filter(Boolean).map((s) => String(s).toLowerCase());
      list = list.filter((it) => {
        const hay = `${JSON.stringify(it.extras ?? {})} ${it.title} ${it.location}`.toLowerCase();
        return ends.every((end) => hay.includes(end));
      });
    }

    const needle = filters.search.trim().toLowerCase();
    if (needle) {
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

    return list;
  }, [items, type, params.from, params.to, filters]);

  // A scoped search with no result should not pretend that the app has no
  // answer at all. Match the site by offering a small set of results from the
  // other categories, but only after the scoped result is known to be empty.
  // This deliberately uses the API directly instead of a second `useListings`
  // call so a normal category visit never starts an unnecessary all-listings
  // request.
  const fallbackTerm = (filters.search || params.to || params.from || '').trim();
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
  const profile = CATEGORY_PROFILES[type];

  return (
    <Screen>
      <ScreenHeader title={title} />
      <Body contentContainerStyle={{ paddingTop: 4 }}>
        {/* Category Profile Overview Card (Item 29) */}
        {profile ? (
          <View style={styles.profileCard}>
            <Txt font="displayBold" size={15} color={colors.ink}>
              {profile.tagline}
            </Txt>
            <View style={styles.profileMeta}>
              <View style={styles.profilePill}>
                <Txt font="bodyBold" size={11} color={colors.green}>
                  {results.length} Verified Listings
                </Txt>
              </View>
              <View style={styles.profilePillMuted}>
                <Txt size={11} color={colors.textMuted}>
                  {profile.season}
                </Txt>
              </View>
            </View>
            <View style={styles.tipRow}>
              <Txt font="bodyBold" size={11.5} color={colors.green}>
                Local Tip:{' '}
              </Txt>
              <Txt size={11.5} color={colors.textMuted} style={{ flex: 1 }}>
                {profile.tip}
              </Txt>
            </View>
          </View>
        ) : null}

        {/* Enhanced Driver Section (Item 26) */}
        {type === 'driver' ? (
          <View style={styles.driverSection}>
            <View style={styles.driverBadgeRow}>
              <View style={styles.driverBadge}>
                <Txt font="bodyBold" size={10.5} color={colors.green}>
                  ✓ 10+ Yrs Mountain Experience
                </Txt>
              </View>
              <View style={styles.driverBadge}>
                <Txt font="bodyBold" size={10.5} color={colors.green}>
                  ✓ Transparent Standard Fares
                </Txt>
              </View>
            </View>

            <Txt font="bodyBold" size={13} color={colors.ink} style={{ marginTop: 12, marginBottom: 8 }}>
              Standard Hill Route Fares (Fixed Rates)
            </Txt>
            <View style={styles.fareList}>
              {DRIVER_FARES.map((f, i) => (
                <View key={i} style={[styles.fareRow, i < DRIVER_FARES.length - 1 && styles.fareBorder]}>
                  <View style={{ flex: 1 }}>
                    <Txt font="bodySemi" size={12} color={colors.ink}>
                      {f.route}
                    </Txt>
                    <Txt size={10.5} color={colors.textFaint} style={{ marginTop: 1 }}>
                      Est. time: {f.time}
                    </Txt>
                  </View>
                  <Txt font="displayBold" size={12.5} color={colors.green}>
                    {f.fare}
                  </Txt>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <Txt size={13} color={colors.inkSoft} style={{ marginBottom: 14 }}>
          {loading ? t('categoryLoading') : t('categoryResults', { count: results.length })}
        </Txt>

        <CategoryFilters type={type} value={filters} onChange={setFilters} />

        {!loading && results.length === 0 ? (
          <>
            <View style={styles.empty}>
              <Txt color={colors.inkSoft} center>
                {fallbackTerm
                  ? t('categoryNoneInCategory', { category: title, query: fallbackTerm })
                  : t('categoryEmpty')}
              </Txt>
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
                    <GridTile key={item.id} item={item} width={tileW} />
                  ))}
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.grid}>
            {results.map((item: ListingDTO) => (
              <GridTile key={item.id} item={item} width={tileW} />
            ))}
          </View>
        )}
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  profileMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
    alignItems: 'center',
  },
  profilePill: {
    backgroundColor: 'rgba(31,143,106,0.10)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  profilePillMuted: {
    backgroundColor: colors.mist,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tipRow: {
    flexDirection: 'row',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    alignItems: 'flex-start',
  },

  driverSection: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  driverBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  driverBadge: {
    backgroundColor: 'rgba(31,143,106,0.08)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  fareList: {
    backgroundColor: colors.mist,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  fareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
  },
  fareBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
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
