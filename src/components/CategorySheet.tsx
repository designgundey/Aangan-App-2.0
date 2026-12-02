import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import {
  ArrowRight,
  ArrowUpRight,
  MagnifyingGlass,
  SquaresFour,
  X,
  type IconProps,
} from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Ag, useAg, useAgStyles } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { listListings } from '@/api/endpoints';
import { useI18n, type StringKey } from '@/i18n';
import { FROM_CATEGORIES } from '@/state/categorySheet';
import { bottomNavH, radius, touch } from '@/theme';

import { Txt } from './Txt';

const CLOUDINARY = 'https://res.cloudinary.com/drgb8w8ak/image/upload/w_700,q_auto,f_auto';
const PHOTOS: Record<string, string> = {
  spot: `${CLOUDINARY}/v1784109903/tigerhill_mcmhxp.webp`,
  homestay: `${CLOUDINARY}/v1784118976/mistpine_qc0xlt.webp`,
  driver: `${CLOUDINARY}/v1784115417/tenzing_ttsbl8.webp`,
  guide: 'https://images.unsplash.com/photo-1551632811-561732d1e306?w=700&q=70&fit=crop&auto=format',
  shop: `${CLOUDINARY}/v1784201627/nathmulls_kecous.webp`,
  cafe: `${CLOUDINARY}/v1784111263/keventers_zwibyf.webp`,
  event: `${CLOUDINARY}/v1784112327/losar_omcdmh.webp`,
  biodiversity: 'https://images.unsplash.com/photo-1542880941-1abfea46bba6?w=700&q=70&fit=crop&auto=format',
};

/**
 * Each tile's wash over its photo. All greens now, from moss to deep pine, so the sheet reads as
 * one family instead of the red, purple and amber washes it had; the shade still varies a little
 * so neighbouring tiles do not blur together.
 *
 * Kept literal (Phase 6): these are washes over photos, which stay dark in both modes, as are the
 * white labels, the glass pills and PHOTO_BASE (the dark stand-in while a photo loads) below.
 */
const TONES: Record<string, { top: string; bottom: string }> = {
  spot: { top: 'rgba(78,130,97,0.30)', bottom: 'rgba(14,34,22,0.90)' },
  homestay: { top: 'rgba(96,140,88,0.30)', bottom: 'rgba(18,38,22,0.90)' },
  driver: { top: 'rgba(60,112,96,0.30)', bottom: 'rgba(12,32,28,0.90)' },
  guide: { top: 'rgba(72,126,90,0.30)', bottom: 'rgba(14,32,22,0.90)' },
  shop: { top: 'rgba(110,142,80,0.30)', bottom: 'rgba(22,38,18,0.90)' },
  cafe: { top: 'rgba(84,128,86,0.30)', bottom: 'rgba(16,34,20,0.90)' },
  event: { top: 'rgba(66,120,104,0.30)', bottom: 'rgba(12,30,26,0.90)' },
  biodiversity: { top: 'rgba(90,140,80,0.30)', bottom: 'rgba(18,36,20,0.90)' },
};

const PHOTO_BASE = '#2C3A2F'; // the photo's dark stand-in, under white labels: same in both modes
const COUNT_LIMIT = 200;

type Category = {
  key: string;
  to: string;
  label: StringKey;
  sub: StringKey;
};

const SPOTS: Category = { key: 'spot', to: '/category/spot', label: 'navSpots', sub: 'catSpotsSub' };

const GRID: Category[] = [
  { key: 'homestay', to: '/category/homestay', label: 'navHomestays', sub: 'catHomestaysSub' },
  { key: 'driver', to: '/category/driver', label: 'navDrivers', sub: 'catDriversSub' },
  { key: 'guide', to: '/category/guide', label: 'navGuides', sub: 'catGuidesSub' },
  { key: 'shop', to: '/category/shop', label: 'navShops', sub: 'catShopsSub' },
  { key: 'cafe', to: '/category/cafe', label: 'navCafes', sub: 'catCafesSub' },
  { key: 'event', to: '/category/event', label: 'navEvents', sub: 'catEventsSub' },
  { key: 'biodiversity', to: '/category/biodiversity', label: 'navBiodiversity', sub: 'catBiodiversitySub' },
];

/**
 * How many public listings there are, overall and per type, read once each time the sheet opens.
 * Null until it arrives (and on the no-server demo), so the tiles fall back to plain wording
 * rather than printing a zero that is not true.
 */
function useListingCounts(visible: boolean) {
  const [counts, setCounts] = useState<{ total: number; byType: Record<string, number>; capped: boolean } | null>(null);

  useEffect(() => {
    if (!visible || !isApiEnabled()) return;
    const controller = new AbortController();
    listListings({ limit: COUNT_LIMIT, signal: controller.signal })
      .then((items) => {
        const byType: Record<string, number> = {};
        items.forEach((item) => {
          byType[item.type] = (byType[item.type] ?? 0) + 1;
        });
        setCounts({ total: items.length, byType, capped: items.length >= COUNT_LIMIT });
      })
      .catch(() => {
        /* the tiles already read fine without a number */
      });
    return () => controller.abort();
  }, [visible]);

  return counts;
}

/**
 * Explore: every category as a photo tile. Rendered as the /explore screen (app/explore.tsx), a page
 * of its own as on the website, so back and the tab bar behave like any other screen.
 */
export function CategorySheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const counts = useListingCounts(visible);

  // Tagged with where it came from, so the category's back button returns to this sheet.
  const open = (to: string) => {
    router.push(`${to}${to.includes('?') ? '&' : '?'}${FROM_CATEGORIES}` as never);
  };

  const search = () => {
    const q = query.trim();
    setQuery('');
    open(q ? `/category/all?q=${encodeURIComponent(q)}` : '/category/all');
  };


  if (!visible) return null;

  const countText = (n: number) => (counts?.capped ? `${n}+` : String(n));
  const homestays = counts?.byType.homestay;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]} pointerEvents="box-none">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottomNavH + Math.max(insets.bottom, 10) + 16 },
        ]}
      >
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Txt font="bodyBold" size={11} color={c.inkStrong} style={styles.eyebrow}>
              {t('navDiscover').toUpperCase()}
            </Txt>
            <Txt font="displayBlack" size={26} color={c.inkStrong} style={{ letterSpacing: -0.4 }}>
              {t('navCategories')}
            </Txt>
          </View>
          <View style={styles.headRight}>
            <View style={styles.region}>
              <Txt font="bodySemi" size={11.5} color={c.ink7}>
                {t('catRegion')}
              </Txt>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={17} color={c.inkStrong} />
            </Pressable>
          </View>
        </View>

        <View style={styles.search}>
          <MagnifyingGlass size={17} color={c.inkMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={search}
            returnKeyType="search"
            placeholder={t('catSearchPlaceholder')}
            placeholderTextColor={c.inkFaint}
            accessibilityLabel={t('catSearchPlaceholder')}
            style={styles.searchInput}
          />
        </View>

        {/* Spots: the hero */}
        <PhotoTile
          category={SPOTS}
          active={pathname === SPOTS.to}
          onPress={() => open(SPOTS.to)}
          style={styles.hero}
        >
          <View style={styles.heroTags}>
            <View style={styles.mostVisited}>
              <Txt font="bodyBold" size={10} color="#FFFFFF" /* on the photo */ style={{ letterSpacing: 1 }}>
                {t('catMostVisited')}
              </Txt>
            </View>
            <View style={styles.spotOffbeatPill}>
              <Txt font="bodyBold" size={9} color="#FFFFFF" /* on the photo */ style={{ letterSpacing: 0.8 }}>
                OFFBEAT
              </Txt>
            </View>
          </View>
          <View style={styles.heroBottom}>
            <View style={{ flex: 1 }}>
              <Txt font="displayBlack" size={24} color="#FFFFFF" /* on the photo */ style={styles.shadow}>
                {t(SPOTS.label)}
              </Txt>
              <Txt size={12.5} color="rgba(255,255,255,0.88)" style={[styles.shadow, { marginTop: 2 }]}>
                {t(SPOTS.sub)}
              </Txt>
            </View>
            <View style={styles.heroGo}>
              <ArrowUpRight size={18} weight="bold" color={c.inkStrong} />
            </View>
          </View>
        </PhotoTile>

        {/* Six categories, two per row */}
        <View style={styles.grid}>
          {GRID.map((category) => {
            const sub =
              category.key === 'homestay' && homestays != null
                ? t('catHomestaysCount', { n: countText(homestays) })
                : t(category.sub);
            return (
              <PhotoTile
                key={category.key}
                category={category}
                active={pathname === category.to}
                onPress={() => open(category.to)}
                style={styles.tile}
              >
                <View style={styles.badge}>
                  <ArrowUpRight size={15} color="#FFFFFF" /* on the photo */ weight="bold" />
                </View>
                <View>
                  <Txt font="displayBold" size={16} color="#FFFFFF" /* on the photo */ style={styles.shadow} numberOfLines={1}>
                    {t(category.label)}
                  </Txt>
                  <Txt size={11.5} color="rgba(255,255,255,0.85)" style={[styles.shadow, { marginTop: 1 }]} numberOfLines={1}>
                    {sub}
                  </Txt>
                </View>
              </PhotoTile>
            );
          })}
        </View>

        {/* Browse all */}
        <Pressable
          accessibilityRole="button"
          onPress={() => open('/category/all')}
          style={({ pressed }) => [styles.browse, pressed && styles.pressed]}
        >
          <View style={styles.browseIcon}>
            <SquaresFour size={18} color={c.r} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt font="bodyBold" size={14}>
              {t('catBrowseAll')}
            </Txt>
            <Txt size={12} lineHeight={17} color={c.inkMuted} style={{ marginTop: 1 }}>
              {counts ? t('catBrowseAllCount', { n: countText(counts.total) }) : t('catBrowseAllSub')}
            </Txt>
          </View>
          <ArrowRight size={17} color={c.inkMuted} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

/**
 * A category photo with its colour wash, laid out by whatever it wraps. If the photo cannot load,
 * the wash sits on a dark base instead, so the label and icon still read.
 */
function PhotoTile({
  category,
  active,
  onPress,
  style,
  children,
}: {
  category: Category;
  active: boolean;
  onPress: () => void;
  style: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const styles = useAgStyles(makeStyles);
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const uri = PHOTOS[category.key];
  const tone = TONES[category.key];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(category.label)}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      <View style={styles.photoTile}>
        {uri && !failed ? (
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setFailed(true)}
            accessibilityIgnoresInvertColors
          />
        ) : null}
        <LinearGradient
          colors={[tone.top, 'rgba(0,0,0,0.05)', tone.bottom]}
          locations={[0, 0.4, 1]}
          style={StyleSheet.absoluteFill}
        />
        {children}
      </View>
    </Pressable>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  // Fills the window beneath the bottom bar, which is painted after it.
  screen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.page },
  content: { paddingHorizontal: 16 },

  head: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 14, paddingHorizontal: 2 },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  eyebrow: { letterSpacing: 1.8, marginBottom: 2 },
  region: {
    backgroundColor: c.soft,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  closeBtn: {
    width: touch,
    height: touch,
    borderRadius: touch / 2,
    backgroundColor: c.soft,
    borderWidth: 1,
    borderColor: c.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },

  search: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.input,
    paddingHorizontal: 14,
    height: 46,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'NotoSans_500Medium',
    fontSize: 14,
    color: c.inkStrong,
    padding: 0,
  },

  photoTile: {
    flex: 1,
    borderRadius: radius.panel,
    overflow: 'hidden',
    backgroundColor: PHOTO_BASE,
    justifyContent: 'space-between',
    padding: 14,
  },

  hero: { marginTop: 14, height: 190 },
  heroTags: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  mostVisited: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  spotOffbeatPill: {
    backgroundColor: 'rgba(29,78,216,0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  heroBottom: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  heroGo: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  tile: { width: '48%', flexGrow: 1, height: 150 },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(12,20,15,0.48)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shadow: {
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },

  browse: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.panel,
    padding: 16,
  },
  browseIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: c.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
});
