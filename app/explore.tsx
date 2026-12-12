import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { Box, CategoryTiles, Icon, MenuRow, PageHead, RoundAction, SearchPill, Status, useAg, type CategoryTile } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { listListings } from '@/api/endpoints';
import { Body, Screen, ScreenHeader } from '@/components';
import { useI18n } from '@/i18n';

/**
 * Explore, as the website's frontend/src/pages/Explore.tsx: every category as a tile, then a way into
 * every listing at once. A page of its own (the header's Search opens it), so the back button works.
 */

const COUNT_LIMIT = 200;

export default function ExploreScreen() {
  const { t } = useI18n();
  const { c } = useAg();
  const [query, setQuery] = useState('');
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
  const search = () => {
    const q = query.trim();
    router.push((q ? `/category/all?q=${encodeURIComponent(q)}` : '/category/all') as never);
  };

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
    <Screen>
      <ScreenHeader />
      <Body padded={false} contentContainerStyle={styles.page} testID="explore-page">
        <PageHead eyebrow={t('agDiscover')} title={t('agCategories')}>
          <Status tone="info" style={{ marginTop: 8 }}>{t('agRegion')}</Status>
        </PageHead>

        <SearchPill value={query} onChange={setQuery} onSubmit={search} placeholder={t('agExSearchPh')} testID="explore-search"
          actions={<RoundAction icon="arrowne" label={t('agSearch')} onPress={search} testID="explore-search-go" />} />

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
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16, paddingTop: 16, paddingBottom: 24, paddingHorizontal: 16 },
});
