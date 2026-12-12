import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';

import { Box, Button, CategoryTiles, Icon, MenuRow, PageHead, SearchPill, Status, useAg, type CategoryTile } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { listListings } from '@/api/endpoints';
import { useI18n } from '@/i18n';

const COUNT_LIMIT = 200;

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
  return (
    <>
      <SearchPill value={query} onChange={setQuery} onSubmit={search} placeholder={t('agExSearchPh')} testID="explore-search" />
      <Button variant="primary" go label={t('agExplore')} onPress={search} testID="explore-search-go" />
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
