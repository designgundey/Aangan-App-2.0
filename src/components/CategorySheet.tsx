import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import {
  ArrowRight,
  ArrowUpRight,
  Car,
  Coffee,
  Confetti,
  House,
  Leaf,
  MagnifyingGlass,
  SquaresFour,
  Storefront,
  type IconProps,
} from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import {
  BackHandler,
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

import { isApiEnabled } from '@/api/client';
import { listListings } from '@/api/endpoints';
import { useI18n, type StringKey } from '@/i18n';
import { bottomNavH, colors, radius } from '@/theme';

import { Txt } from './Txt';

/**
 * The full-screen category browser that rises from the Categories tab
 * (frontend/src/components/CategorySheet.tsx).
 *
 * Covers the whole screen rather than sitting in a bottom sheet, so it does not
 * use `Sheet`. It is also not a `Modal`: the site layers the sheet *under* the
 * bottom bar so the Categories tab stays tappable and keeps toggling it, and a
 * modal would cover the bar instead. Rendering it as an absolutely positioned
 * sibling painted before the bar reproduces that stacking. The tab and Android's
 * back gesture are how it closes.
 */

/**
 * One photograph per category, all of real Darjeeling places, taken from the listings aangan
 * ships with (backend/src/seed_data.ts). Cloudinary resizes on delivery (`w_700,q_auto,f_auto`)
 * so the sheet does not pull full-resolution originals over a hill-station connection.
 */
const CLOUDINARY = 'https://res.cloudinary.com/drgb8w8ak/image/upload/w_700,q_auto,f_auto';
const PHOTOS: Record<string, string> = {
  spot: `${CLOUDINARY}/v1784109903/tigerhill_mcmhxp.webp`,
  homestay: `${CLOUDINARY}/v1784118976/mistpine_qc0xlt.webp`,
  driver: `${CLOUDINARY}/v1784115417/tenzing_ttsbl8.webp`,
  shop: `${CLOUDINARY}/v1784201627/nathmulls_kecous.webp`,
  cafe: `${CLOUDINARY}/v1784111263/keventers_zwibyf.webp`,
  event: `${CLOUDINARY}/v1784112327/losar_omcdmh.webp`,
  biodiversity: 'https://images.unsplash.com/photo-1542880941-1abfea46bba6?w=700&q=70&fit=crop&auto=format',
};

/**
 * Each tile's colour, from the design: a wash over the photo that fades to a deep shade at the
 * bottom, so the white label reads on any picture and the grid keeps its warm-to-cool rhythm.
 */
const TONES: Record<string, { top: string; bottom: string }> = {
  spot: { top: 'rgba(214,122,84,0.35)', bottom: 'rgba(38,24,40,0.9)' },
  homestay: { top: 'rgba(170,110,70,0.35)', bottom: 'rgba(40,28,20,0.9)' },
  driver: { top: 'rgba(92,120,138,0.35)', bottom: 'rgba(22,34,40,0.9)' },
  shop: { top: 'rgba(190,140,60,0.35)', bottom: 'rgba(48,34,14,0.9)' },
  cafe: { top: 'rgba(196,90,70,0.35)', bottom: 'rgba(50,20,16,0.9)' },
  event: { top: 'rgba(140,90,170,0.35)', bottom: 'rgba(34,20,44,0.9)' },
  biodiversity: { top: 'rgba(90,140,80,0.35)', bottom: 'rgba(18,36,20,0.9)' },
};

/** Shown under a photo while it loads, and instead of it if it fails. */
const PHOTO_BASE = '#2C3A2F';
/** The public feed's own ceiling (MAX_PAGE_SIZE in backend/src/routes/listings.ts). */
const COUNT_LIMIT = 200;

type Category = {
  key: string;
  to: string;
  label: StringKey;
  sub: StringKey;
  Icon: React.ComponentType<IconProps>;
};

const SPOTS: Category = { key: 'spot', to: '/category/spot', label: 'navSpots', sub: 'catSpotsSub', Icon: ArrowUpRight };

/** The six categories under the hero, in the design's order. */
const GRID: Category[] = [
  { key: 'homestay', to: '/category/homestay', label: 'navHomestays', sub: 'catHomestaysSub', Icon: House },
  { key: 'driver', to: '/category/driver', label: 'navDrivers', sub: 'catDriversSub', Icon: Car },
  { key: 'shop', to: '/category/shop', label: 'navShops', sub: 'catShopsSub', Icon: Storefront },
  { key: 'cafe', to: '/category/cafe', label: 'navCafes', sub: 'catCafesSub', Icon: Coffee },
  { key: 'event', to: '/category/event', label: 'navEvents', sub: 'catEventsSub', Icon: Confetti },
  { key: 'biodiversity', to: '/category/biodiversity', label: 'navBiodiversity', sub: 'catBiodiversitySub', Icon: Leaf },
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

export function CategorySheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const counts = useListingCounts(visible);

  const open = (to: string) => {
    onClose();
    router.push(to as never);
  };

  const search = () => {
    const q = query.trim();
    setQuery('');
    open(q ? `/category/all?q=${encodeURIComponent(q)}` : '/category/all');
  };

  // Android's back gesture closes the sheet instead of leaving the screen
  // behind it — the job `Modal`'s `onRequestClose` used to do.
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  if (!visible) return null;

  const countText = (n: number) => (counts?.capped ? `${n}+` : String(n));
  const homestays = counts?.byType.homestay;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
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
            <Txt font="bodyBold" size={11} color={colors.ink} style={styles.eyebrow}>
              {t('navDiscover').toUpperCase()}
            </Txt>
            <Txt font="displayBlack" size={26} color={colors.ink} style={{ letterSpacing: -0.4 }}>
              {t('navCategories')}
            </Txt>
          </View>
          <View style={styles.region}>
            <Txt font="bodySemi" size={11.5} color={colors.textBody}>
              {t('catRegion')}
            </Txt>
          </View>
        </View>

        <View style={styles.search}>
          <MagnifyingGlass size={17} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={search}
            returnKeyType="search"
            placeholder={t('catSearchPlaceholder')}
            placeholderTextColor={colors.textFaint}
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
          <View style={styles.mostVisited}>
            <Txt font="bodyBold" size={10} color="#FFFFFF" style={{ letterSpacing: 1 }}>
              {t('catMostVisited')}
            </Txt>
          </View>
          <View style={styles.heroBottom}>
            <View style={{ flex: 1 }}>
              <Txt font="displayBlack" size={24} color="#FFFFFF" style={styles.shadow}>
                {t(SPOTS.label)}
              </Txt>
              <Txt size={12.5} color="rgba(255,255,255,0.88)" style={[styles.shadow, { marginTop: 2 }]}>
                {t(SPOTS.sub)}
              </Txt>
            </View>
            <View style={styles.heroGo}>
              <ArrowUpRight size={18} weight="bold" color={colors.ink} />
            </View>
          </View>
        </PhotoTile>

        {/* Six categories, two per row */}
        <View style={styles.grid}>
          {GRID.map((category) => {
            const { Icon } = category;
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
                  <Icon size={15} color="#FFFFFF" />
                </View>
                <View>
                  <Txt font="displayBold" size={16} color="#FFFFFF" style={styles.shadow} numberOfLines={1}>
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
            <SquaresFour size={18} color={colors.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt font="bodyBold" size={14}>
              {t('catBrowseAll')}
            </Txt>
            <Txt size={12} lineHeight={17} color={colors.textMuted} style={{ marginTop: 1 }}>
              {counts ? t('catBrowseAllCount', { n: countText(counts.total) }) : t('catBrowseAllSub')}
            </Txt>
          </View>
          <ArrowRight size={17} color={colors.textMuted} />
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
      <View style={[styles.photoTile, active && styles.tileActive]}>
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

const styles = StyleSheet.create({
  // Fills the window beneath the bottom bar, which is painted after it.
  screen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16 },

  head: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 14, paddingHorizontal: 2 },
  eyebrow: { letterSpacing: 1.8, marginBottom: 2 },
  region: {
    marginTop: 2,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },

  search: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    paddingHorizontal: 14,
    height: 46,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: colors.text,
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
  // The category being browsed right now, when the sheet is opened from its page.
  tileActive: { borderWidth: 2.5, borderColor: colors.gold },

  hero: { marginTop: 14, height: 190 },
  mostVisited: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroBottom: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  heroGo: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  tile: { width: '48%', flexGrow: 1, height: 150 },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(12,20,15,0.38)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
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
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.panel,
    padding: 16,
  },
  browseIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
});
