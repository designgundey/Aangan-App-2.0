import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import {
  AgText,
  Banners,
  Grid,
  GuideCard,
  HomeSection,
  HomeTiles,
  Icon,
  JoinCard,
  Press,
  SeeAllLink,
  ShopCard,
  SpotCard,
  StayCard,
  useAg,
} from '@/ag';
import { isApiEnabled } from '@/api/client';
import { listPromotions, type PromotionDTO } from '@/api/endpoints';
import { Body, ConnectionBanner, Screen } from '@/components';
import { SpotTileSkeleton, StayTileSkeleton } from '@/components/category';
import { HomeSearch, RouteFareCard, SuggestPlace } from '@/components/home';
import { useListings } from '@/data/useListings';
import { useI18n } from '@/i18n';
import { pickRail } from '@/lib/homeRail';
import { lastRidePoint } from '@/lib/lastRidePoint';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { useScrollBus } from '@/state/scrollContext';

/**
 * Home, as the website's frontend/src/pages/Discover.tsx (Aangan 2.0): the photo carousel, the red
 * search row, six category cards, List your Business, then one section per kind of listing under a
 * wavy rule, and List your Business and the six cards again at the end. Home is the same on both
 * sides; a host's dashboard opens from Account (2026-11-27). Suggest a place sits under Offbeat Places.
 * Car & Driver starts from where this traveller last looked for a ride (lib/lastRidePoint.ts).
 */

/** How many of each kind a section shows (the website's PER). */
const PER = { spot: 4, homestay: 5, guide: 9, driver: 4, cafe: 9, shop: 9, biodiversity: 4, event: 4 } as const;
/** Hosts' own listings: a longer page, so a business approved in the last two weeks gets a place (lib/homeRail.ts). */
const HOST_PAGE = 60;

type Point = { lat: number; lng: number };

function useRail(type: keyof typeof PER, host: boolean, near?: Point | null) {
  const { items, loading } = useListings(type, { limit: host ? HOST_PAGE : PER[type], ride: near ? { near } : undefined });
  return useMemo(() => {
    if (!host) return { items: items.slice(0, PER[type]), fresh: new Set<string>(), loading };
    const picked = pickRail(items, PER[type]);
    return { items: picked.items, fresh: new Set(Array.from(picked.fresh, String)), loading };
  }, [items, loading, host, type]);
}

export default function HomeScreen() {
  const { t } = useI18n();
  const { publish } = useScrollBus();
  useEffect(() => {
    publish(0);
  }, [publish]);

  const spots = useRail('spot', false);
  const stays = useRail('homestay', true);
  const guides = useRail('guide', true);
  // Drivers nearest where this traveller last looked for a ride, best first; else the best anywhere.
  const [ridePoint, setRidePoint] = useState<Point | null>(null);
  useEffect(() => {
    lastRidePoint().then(setRidePoint).catch(() => {});
  }, []);
  const drivers = useRail('driver', true, ridePoint);
  const cafes = useRail('cafe', true);
  const shops = useRail('shop', true);
  const nature = useRail('biodiversity', false);
  const events = useRail('event', false);
  const loading = spots.loading || stays.loading;

  const [deals, setDeals] = useState<PromotionDTO[]>([]);
  useEffect(() => {
    if (!isApiEnabled()) return undefined;
    const ctl = new AbortController();
    listPromotions(ctl.signal).then(setDeals).catch(() => {});
    return () => ctl.abort();
  }, []);

  const seeAll = t('agSeeAll');
  const see = (go: string, testID?: string) => <SeeAllLink label={seeAll} go={go} testID={testID} />;

  return (
    <Screen>
      <Body
        padded={false}
        contentContainerStyle={styles.page}
        onScroll={(e) => publish(e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={32}
        testID="home"
      >
        <ConnectionBanner />
        <Banners />
        <HomeSearch />
        <HomeTiles testIDPrefix="home-tile-" />
        <JoinCard />

        {deals.length > 0 ? (
          <HomeSection eyebrow={t('agEyebrowDeals')} title={t('agTrending')}>
            <Grid items={deals} n={2} gap={12} render={(d) => <DealCard d={d} />} />
          </HomeSection>
        ) : null}

        {loading ? <AgText variant="small" accessibilityLiveRegion="polite">{t('d3Loading')}</AgText> : null}

        {spots.loading || spots.items.length ? (
          <HomeSection eyebrow={t('homeMustVisit')} title={t('agTileSpots')} action={see('/category/spot')}>
            {spots.loading && !spots.items.length ? (
              <Grid items={[0, 1, 2, 3]} n={2} gap={12} render={() => <SpotTileSkeleton />} />
            ) : (
              <Grid items={spots.items} n={2} gap={12} render={(it) => <SpotCard it={it} testID={`spot-tile-${it.id}`} />} />
            )}
            <SuggestPlace />
          </HomeSection>
        ) : null}

        {stays.loading || stays.items.length ? (
          <HomeSection tone="band" eyebrow={t('homeStayLocal')} title={t('agTileStays')} action={see('/category/homestay')}>
            <View style={{ gap: 12 }}>
              {stays.loading && !stays.items.length ? [0, 1].map((i) => <StayTileSkeleton key={i} />) : null}
              {stays.items.map((h, i) => (
                <StayCard key={h.id} it={h} wide alt={i % 2 === 1} ctaLabel={t('ctaReserve')} testID={`stay-tile-${h.id}`} />
              ))}
            </View>
          </HomeSection>
        ) : null}

        {guides.items.length ? (
          <HomeSection tone="soft" eyebrow={t('agEyebrowGuides')} title={t('agTileGuides')} action={see('/category/guide')}>
            <Grid items={guides.items} n={3} gap={8} render={(g) => <GuideCard it={g} fresh={guides.fresh.has(String(g.id))} testID={`guide-tile-${g.id}`} />} />
          </HomeSection>
        ) : null}

        <HomeSection eyebrow={t('agEyebrowCars')} title={t('agTileCars')}
          action={<SeeAllLink label={t('agFindRide')} go="/category/driver" icon="search" />}>
          <View style={{ gap: 12 }}>
            {drivers.items.map((d, i) => (
              <StayCard key={d.id} it={d} wide selfie alt={i % 2 === 1} ctaLabel={t('ctaReserve')} testID={`driver-tile-${d.id}`} />
            ))}
            {/* The fare guide sits here, as on the website (its own look moves over in Phase 3). */}
            <RouteFareCard />
          </View>
        </HomeSection>

        {cafes.items.length ? (
          <HomeSection tone="band" eyebrow={t('agEyebrowEat')} title={t('agCafesTitle')} action={see('/category/cafe')}>
            <Grid items={cafes.items} n={3} gap={8} render={(c) => <ShopCard it={c} fresh={cafes.fresh.has(String(c.id))} testID={`cafe-tile-${c.id}`} />} />
          </HomeSection>
        ) : null}

        {shops.items.length ? (
          <HomeSection tone="band" eyebrow={t('agEyebrowShop')} title={t('agTileShops')} action={see('/category/shop')}>
            <Grid items={shops.items} n={3} gap={8} render={(x) => <ShopCard it={x} fresh={shops.fresh.has(String(x.id))} testID={`shop-tile-${x.id}`} />} />
          </HomeSection>
        ) : null}

        {nature.items.length ? (
          <HomeSection eyebrow={t('agEyebrowNature')} title={t('agNatureTitle')} action={see('/category/biodiversity')}>
            <Grid items={nature.items} n={2} gap={12} render={(it) => <SpotCard it={it} testID={`nature-tile-${it.id}`} />} />
          </HomeSection>
        ) : null}

        {events.items.length ? (
          <HomeSection eyebrow={t('agEyebrowEvents')} title={t('agFestivals')} action={see('/category/event')} testID="home-events">
            <Grid items={events.items} n={2} gap={12} render={(it) => <SpotCard it={it} testID={`event-tile-${it.id}`} />} />
          </HomeSection>
        ) : null}

        {/* List your Business and the six categories again at the end, as the website repeats them. */}
        <View style={styles.end}>
          <JoinCard end />
          <HomeTiles />
        </View>
      </Body>
    </Screen>
  );
}

/** An offer an admin switched on (GET /api/promotions), drawn as a spot card. */
/** The website's paths ("/homestays") as the app's ("/category/homestay"); the app's own pass through. */
const WEB_PATHS: Record<string, string> = {
  '/homestays': 'homestay', '/drivers': 'driver', '/spots': 'spot', '/cafes': 'cafe', '/shops': 'shop',
  '/guides': 'guide', '/events': 'event', '/biodiversity': 'biodiversity',
};
const dealHref = (link: string) => {
  const kind = WEB_PATHS[(link || '').replace(/\/$/, '')];
  if (kind) return `/category/${kind}`;
  return link && link.startsWith('/') ? link : '/explore';
};

function DealCard({ d }: { d: PromotionDTO }) {
  const ag = useAg();
  return (
    <Press accessibilityRole="link" accessibilityLabel={d.title} onPress={() => router.push(dealHref(d.link) as never)}
      style={[styles.deal, { backgroundColor: ag.c.blush, boxShadow: ag.shadow.warm }]} testID={`deal-${d.id}`}>
      {d.image ? <Image source={{ uri: fixMediaUrl(d.image) }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.9)']} locations={[0.2, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <View style={{ padding: 12, gap: 2 }}>
        {d.tag ? <AgText variant="tag" color="#FFFFFF" /* on the photo */ style={{ fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase' }}>{d.tag}</AgText> : null}
        <AgText variant="lead" color="#FFFFFF" /* on the photo */ numberOfLines={2} style={{ fontFamily: 'NotoSans_600SemiBold', fontSize: 15, lineHeight: 20 }}>{d.title}</AgText>
        {d.subtitle ? (
          <View style={styles.dealSub}>
            <Icon name="star" size={12} color="#FFFFFF" /* on the photo */ />
            <AgText variant="tag" color="#FFFFFF" /* on the photo */ numberOfLines={1} style={{ fontSize: 11, letterSpacing: 0, flexShrink: 1 }}>{d.subtitle}</AgText>
          </View>
        ) : null}
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16, paddingTop: 4, paddingHorizontal: 16 },
  end: { position: 'relative', gap: 14, marginTop: 12, paddingTop: 22 },
  deal: { aspectRatio: 3 / 4, borderRadius: 20, overflow: 'hidden', justifyContent: 'flex-end' },
  dealSub: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', maxWidth: '100%', marginTop: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.45)' },
});

