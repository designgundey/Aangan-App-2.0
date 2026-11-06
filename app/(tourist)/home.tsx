import { Redirect, useRouter } from 'expo-router';
import { Compass } from 'phosphor-react-native';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ListingDTO } from '@/api/types';
import { Body, ConnectionBanner, Screen, Txt } from '@/components';
import {
  DealsStrip,
  FeedCard,
  FeedPagination,
  FeedTabs,
  HeroSearch,
  HomeHero,
  HomestayGrid,
  PlanBanner,
  RouteFareCard,
  ProviderBanner,
  SectionHead,
  SpotRail,
  type FeedTab,
  HostFeedStrip,
} from '@/components/home';
import { useListings } from '@/data/useListings';
import { rankRecommendations } from '@/data/recommendations';
import { useI18n } from '@/i18n';
import { useAudience } from '@/lib/audience';
import { useScrollBus } from '@/state/scrollContext';
import { useStore } from '@/state/store';
import { colors, gutter, useLayout } from '@/theme';

/**
 * 01 · HOME — the site's home page (frontend/src/pages/Discover.tsx), in the
 * order it lays things out: hero, trending, route guide, featured spots,
 * homestay quick-pick, the feed, then the provider banner.
 */

/**
 * Six fills three rows of the site's two-column desktop grid exactly, and is
 * about as far as anyone scrolls a phone before wanting a control rather than
 * more feed.
 */
const FEED_PAGE_SIZE = 6;

/** The canonical category order, used to keep the filter row stable. */
// The website's order (Discover filter row): Spots, Homestays, Drivers, Shops, Cafes, Events, Biodiversity.
const TYPE_ORDER = ['spot', 'homestay', 'driver', 'shop', 'cafe', 'event', 'biodiversity'];

const TYPE_LABEL: Record<string, string> = {
  homestay: 'navHomestays',
  spot: 'navSpots',
  cafe: 'navCafes',
  biodiversity: 'navBiodiversity',
  driver: 'navDrivers',
  shop: 'navShops',
  event: 'navEvents',
};

export default function HomeScreen() {
  const { side } = useAudience();
  const router = useRouter();
  const { t } = useI18n();
  const { state } = useStore();
  const { height, isWide } = useLayout();
  const { publish } = useScrollBus();
  const [viewportH, setViewportH] = useState(0);
  const [feedType, setFeedType] = useState('all');
  const [feedPage, setFeedPage] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const insets = useSafeAreaInsets();
  const scrollYRef = useRef(0);
  const feedHeadRef = useRef<View>(null);
  const feedYRef = useRef(0);
  // Drives the slide-in of the feed when the tab changes.
  const slideX = useRef(new Animated.Value(0)).current;
  const slideOpacity = useRef(new Animated.Value(1)).current;
  const slideDir = useRef(0);

  useLayoutEffect(() => {
    if (!slideDir.current) return;
    slideX.setValue(slideDir.current * 56);
    slideDir.current = 0;
    Animated.parallel([
      Animated.timing(slideX, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideOpacity, { toValue: 1, duration: 240, useNativeDriver: true }),
    ]).start();
  }, [feedType, slideX, slideOpacity]);

  // Reset nav-hidden state when this screen mounts
  useEffect(() => { publish(0); }, [publish]);

  const { items: all } = useListings('', { limit: 40 });
  const { items: spots } = useListings('spot', { limit: 8 });
  const { items: homestays } = useListings('homestay', { limit: 8 });

  // Interleave for variety, as the site does: homestay, spot, cafe, …
  const feed = useMemo(() => {
    const varied = TYPE_ORDER.flatMap((type) => all.filter((x) => x.type === type));
    return rankRecommendations(varied, state.user.interests, state.savedIds);
  }, [all, state.user.interests, state.savedIds]);

  /**
   * Only offer a pill for a type the feed actually contains, in the canonical
   * order — an "Events" tab that always lands on an empty grid is worse than no
   * tab. Counts come along so each pill can show its weight.
   */
  const tabs: FeedTab[] = useMemo(() => {
    const counts = feed.reduce<Record<string, number>>((acc, it) => {
      acc[it.type] = (acc[it.type] || 0) + 1;
      return acc;
    }, {});
    return [
      { key: 'all', label: t('filterAll'), count: feed.length },
      ...TYPE_ORDER.filter((type) => counts[type]).map((type) => ({
        key: type,
        label: t(TYPE_LABEL[type] as never),
        count: counts[type],
      })),
    ];
  }, [feed, t]);

  const filtered = useMemo(
    () => (feedType === 'all' ? feed : feed.filter((it: ListingDTO) => it.type === feedType)),
    [feed, feedType],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / FEED_PAGE_SIZE));
  // Clamped rather than stored blindly: switching from a 24-item tab on page 4
  // to a 3-item tab would otherwise render an empty grid.
  const page = Math.min(feedPage, pageCount - 1);
  const visible = filtered.slice(page * FEED_PAGE_SIZE, (page + 1) * FEED_PAGE_SIZE);

  /**
   * Brings the "Explore Darjeeling" heading to the top of the screen. The page runs under the
   * status bar, so the heading is placed just below it rather than at y = 0, where the tail of the
   * section above would show behind the clock.
   */
  const scrollToFeed = () => {
    // Measured at the moment of the tap rather than from a stored layout offset: the sections
    // above fill in as their listings arrive, so any offset captured earlier goes stale.
    const statusBar = Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0);
    const head = feedHeadRef.current;
    if (!head) {
      scrollRef.current?.scrollTo({ y: feedYRef.current, animated: true });
      return;
    }
    head.measureInWindow((_x, windowY) => {
      const y = scrollYRef.current + windowY - (statusBar + 12);
      scrollRef.current?.scrollTo({ y: Math.max(0, y), animated: true });
    });
  };

  // "Explore ↓" in the hero points at this feed.
  const goToFeed = scrollToFeed;

  const goToPage = (next: number) => {
    setFeedPage(next);
    // Paging without this leaves you at the bottom of the old page, looking at
    // the last two cards of the new one.
    scrollToFeed();
  };

  // On phones the hero fills the first screen exactly, so no strip of page background shows
  // between the video and the bottom nav. The nav sits below the screen in the root layout
  // (app/_layout.tsx), so the scroll view's own height already ends at the nav's top edge.
  const heroH = isWide ? Math.round(height * 0.86) : viewportH || Math.round(height * 0.86);

  // Home is for travelling; on the business side it is the host's own dashboard.
  if (side === 'business') return <Redirect href={'/(provider)/dashboard' as never} />;

  return (
    <Screen edges="none">
      <Body
        ref={scrollRef}
        padded={false}
        bottomPad={0}
        contentContainerStyle={styles.page}
        onLayout={(e) => setViewportH(e.nativeEvent.layout.height)}
        onScroll={(e) => {
          scrollYRef.current = e.nativeEvent.contentOffset.y;
          publish(e.nativeEvent.contentOffset.y);
        }}
        scrollEventThrottle={16}
      >
        {/* The hero runs under the status bar, as the site's runs under its header. */}
        <HomeHero height={heroH} onExplore={goToFeed}>
          <HeroSearch />
        </HomeHero>

        <View style={styles.section}>
          {/* Says whether any of this is real. Renders nothing when the backend is healthy. */}
          <ConnectionBanner />
        </View>

        <View style={styles.section}>
          <DealsStrip />
        </View>

        {/* The website's Route & Driver Fare Guide, in the same place (after Trending). */}
        <View style={styles.section}>
          <RouteFareCard />
        </View>

        {/* App-only: the day-by-day trip planner. */}
        <View style={styles.section}>
          <PlanBanner />
        </View>

        <View style={styles.section}>
          <SectionHead
            eyebrow={t('homeMustVisit')}
            title={t('categorySpotTitle')}
            seeAll="/category/spot"
          />
        </View>
        <SpotRail spots={spots} />

        <View style={styles.section}>
          <SectionHead
            eyebrow={t('homeStayLocal')}
            title={t('categoryHomestayTitle')}
            seeAll="/category/homestay"
          />
          <HomestayGrid homestays={homestays} />
        </View>

        {/* Hosts' own posts. Hidden by itself while there are none. */}
        <View style={styles.sectionFlush}>
          <HostFeedStrip />
        </View>

        <View
          style={[styles.section, styles.exploreSection]}
          onLayout={(e) => {
            feedYRef.current = e.nativeEvent.layout.y;
          }}
        >
          <View
            ref={feedHeadRef}
            style={styles.feedHead}
            // This native view-retention hint must not become an HTML attribute on web.
            {...(Platform.OS === 'web' ? {} : { collapsable: false })}
          >
            <Compass size={20} color={colors.pine} />
            <Txt font="displayBlack" size={26} color={colors.ink}>
              {t('homeExploreDarjeeling')}
            </Txt>
          </View>
        </View>

        <View style={styles.tabs}>
          <FeedTabs
            tabs={tabs}
            active={feedType}
            onSelect={(key) => {
              if (key === feedType) return;
              // New tab to the right of the old one: content enters from the right, and the
              // reverse for a tab to the left, so the motion matches the pill row's order.
              const dir = tabs.findIndex((x) => x.key === key) > tabs.findIndex((x) => x.key === feedType) ? 1 : -1;
              // Hide the old cards now; the slide-in starts once the new ones have rendered
              // (the effect below), so the motion is of the new tab and not of the old one.
              slideDir.current = dir;
              slideOpacity.setValue(0);
              setFeedType(key);
              setFeedPage(0);
            }}
          />
        </View>

        <Animated.View
          style={[styles.section, styles.feed, { opacity: slideOpacity, transform: [{ translateX: slideX }] }]}
        >
          {visible.map((item) => (
            <FeedCard key={item.id} item={item} />
          ))}

          <FeedPagination page={page} pageCount={pageCount} onGo={goToPage} />

          {filtered.length > 0 ? (
            <Txt size={12} color={colors.inkSoft} center style={{ marginTop: 12 }}>
              {t('homeShowingRange', {
                from: page * FEED_PAGE_SIZE + 1,
                to: Math.min((page + 1) * FEED_PAGE_SIZE, filtered.length),
                total: filtered.length,
              })}
            </Txt>
          ) : null}
        </Animated.View>

        <View style={styles.section}>
          <ProviderBanner />
        </View>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 0 },
  section: { paddingHorizontal: gutter, paddingTop: 28 },
  // Full-bleed: the rail scrolls edge to edge and pads its own content.
  sectionFlush: { paddingTop: 28 },
  exploreSection: { paddingTop: 80 },
  tabs: { paddingTop: 16 },
  feedHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  feed: { gap: 20, paddingTop: 20 },
});
