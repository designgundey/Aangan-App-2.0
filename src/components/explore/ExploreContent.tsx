import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AgText, Box, Button, CategoryTiles, Chip, Chips, Icon, listingHref, MenuRow, PageHead, Press, SearchPill, Status, useAg, type CategoryTile } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { listingsPage } from '@/api/discovery';
import { listListings } from '@/api/endpoints';
import type { ListingDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { placeMatches } from '@/lib/discoveryFilters';

const COUNT_LIMIT = 200;

const ss = StyleSheet.create({
  suggest: { gap: 4 },
  match: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 4 },
});

/** Search for anything in /category/all: the shared search box and Explore button. */
function useExploreSearch(onGo?: () => void) {
  const [query, setQuery] = useState('');
  const search = () => {
    const q = query.trim();
    onGo?.();
    router.push((q ? `/category/all?q=${encodeURIComponent(q)}` : '/category/all') as never);
  };
  return { query, setQuery, search };
}

/**
 * Just the search: the box and one big Explore button under it. The header's search popup shows
 * this alone, over the faded screen; `onGo` closes the popup as the search opens.
 */
export function ExploreSearch({ onGo }: { onGo?: () => void }) {
  const { t } = useI18n();
  const { query, setQuery, search } = useExploreSearch(onGo);
  const { c } = useAg();
  // Suggestions as you type (Home's search box does the same): places in the hills, and up to five
  // listings that match, asked for 0.3 s after the typing stops.
  const [matches, setMatches] = useState<ListingDTO[]>([]);
  const [matching, setMatching] = useState(false);
  const term = query.trim();
  useEffect(() => {
    if (term.length < 2) {
      setMatches([]);
      setMatching(false);
      return undefined;
    }
    setMatching(true);
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      listingsPage({ q: term, limit: 5 }, ctl.signal)
        // A fallback (no word matched, so a whole kind came back) is not a match.
        .then((r) => setMatches(r.search?.fallback ? [] : r.items))
        .catch(() => !ctl.signal.aborted && setMatches([]))
        .finally(() => !ctl.signal.aborted && setMatching(false));
    }, 300);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [term]);
  const places = term ? placeMatches(term).slice(0, 8) : [];
  const open = (m: ListingDTO) => {
    onGo?.();
    router.push(listingHref(m) as never);
  };

  return (
    <>
      <SearchPill value={query} onChange={setQuery} onSubmit={search} placeholder={t('agExSearchPh')} testID="explore-search" />
      {term && (places.length || matching || matches.length) ? (
        <View style={ss.suggest} testID="explore-suggest">
          {places.length ? (
            <Chips>
              {places.map((p) => <Chip key={p} label={p} onPress={() => setQuery(p)} testID={`explore-suggest-place-${p}`} />)}
            </Chips>
          ) : null}
          {matching && !matches.length ? <ActivityIndicator size="small" color={c.r} style={{ alignSelf: 'flex-start' }} /> : null}
          {matches.map((m) => (
            <Press key={m.id} accessibilityRole="link" accessibilityLabel={m.title} onPress={() => open(m)} style={ss.match} testID={`explore-suggest-${m.id}`}>
              <Icon name="search" size={18} color={c.inkMuted} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <AgText variant="lead" numberOfLines={1} style={{ fontSize: 16, lineHeight: 21 }}>{m.title}</AgText>
                {m.location ? <AgText variant="small" numberOfLines={1} style={{ fontSize: 13 }}>{String(m.location)}</AgText> : null}
              </View>
              <Icon name="arrowne" size={16} color={c.r} />
            </Press>
          ))}
        </View>
      ) : null}
      <Button variant="primary" go label={t('agSearchNow')} onPress={search} testID="explore-search-go" />
    </>
  );
}

/**
 * Explore's content, as the website's frontend/src/pages/Explore.tsx: a search, every category as a
 * tile, then a way into every listing at once. The /explore page; the header's search popup shows
 * only its ExploreSearch.
 */
export function ExploreContent() {
  const { t } = useI18n();
  const { c } = useAg();
  const [counts, setCounts] = useState<{ total: number; byType: Record<string, number>; capped: boolean } | null>(null);

  // How many places there are, for the homestay tile and Browse all; the tiles read fine without.
  useEffect(() => {
    if (!isApiEnabled()) return undefined;
    let live = true;
    listListings({ limit: COUNT_LIMIT })
      .then((items) => {
        if (!live) return;
        const byType: Record<string, number> = {};
        items.forEach((it) => {
          byType[it.type] = (byType[it.type] ?? 0) + 1;
        });
        setCounts({ total: items.length, byType, capped: items.length >= COUNT_LIMIT });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const countText = (n: number) => (counts?.capped ? `${n}+` : String(n));

  const tiles: CategoryTile[] = [
    {
      key: 'homestay', go: '/category/homestay', icon: 'home', title: t('agTileStays'),
      sub: counts?.byType.homestay != null ? t('agExHomestayCount', { n: countText(counts.byType.homestay) }) : t('agExHomestaySub'),
    },
    { key: 'driver', go: '/category/driver', icon: 'car', title: t('agTileCars'), sub: t('agExDriverSub') },
    { key: 'spot', go: '/category/spot', icon: 'mountain', title: t('agTileSpots'), sub: t('agExSpotSub') },
    { key: 'cafe', go: '/category/cafe', icon: 'cup', title: t('agCafesTitle'), sub: t('agExCafeSub') },
    { key: 'shop', go: '/category/shop', icon: 'bag', title: t('agTileShops'), sub: t('agExShopSub') },
    { key: 'guide', go: '/category/guide', icon: 'trek', title: t('agTileGuides'), sub: t('agExGuideSub') },
    { key: 'event', go: '/category/event', icon: 'party', title: t('agFestivals'), sub: t('agExEventSub') },
    { key: 'biodiversity', go: '/category/biodiversity', icon: 'leaf', title: t('agNatureTitle'), sub: t('agExNatureSub') },
  ];

  return (
    <>
      <PageHead eyebrow={t('agDiscover')} title={t('agCategories')}>
        <Status tone="info" style={{ marginTop: 8 }}>{t('agRegion')}</Status>
      </PageHead>

      <ExploreSearch />

      <CategoryTiles tiles={tiles} testIDPrefix="explore-" label={t('agCategories')} />

      <Box style={{ paddingVertical: 4, gap: 0 }}>
        <MenuRow
          icon="search"
          title={t('agBrowseAll')}
          sub={counts ? t('agBrowseAllCount', { n: countText(counts.total) }) : t('agBrowseAllSub')}
          right={<Icon name="arrowne" size={18} color={c.r} />}
          onPress={() => router.push('/category/all' as never)}
          last
          testID="explore-browse-all"
        />
      </Box>
    </>
  );
}
