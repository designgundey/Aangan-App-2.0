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
import { FROM_CATEGORIES } from '@/state/categorySheet';
import { bottomNavH, colors, radius } from '@/theme';

import { Txt } from './Txt';

const CLOUDINARY = 'https://res.cloudinary.com/drgb8w8ak/image/upload/w_700,q_auto,f_auto';
const PHOTOS: Record<string, string> = {
  spot: `${CLOUDINARY}/v1784109903/tigerhill_mcmhxp.webp`,
  homestay: `${CLOUDINARY}/v1784118976/mistpine_qc0xlt.webp`,
  driver: `${CLOUDINARY}/v1784115417/tenzing_ttsbl8.webp`,
  shop: `${CLOUDINARY}/v1784201627/nathmulls_kecous.webp`,
  cafe: `${CLOUDINARY}/v1784111263/keventers_zwibyf.webp`,
  event: `${CLOUDINARY}/v1784112327/losar_omcdmh.webp`,
  biodiversity: 'https://images.unsplash.com/photo-1542880941-1abfea46bba6?w=700&q=70&fit=crop&auto=format',
  offbeat: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=700&q=70&fit=crop&auto=format',
};

/**
 * Each tile's wash over its photo. All greens now, from moss to deep pine, so the sheet reads as
 * one family instead of the red, purple and amber washes it had; the shade still varies a little
 * so neighbouring tiles do not blur together.
 */
const TONES: Record<string, { top: string; bottom: string }> = {
  spot: { top: 'rgba(78,130,97,0.30)', bottom: 'rgba(14,34,22,0.90)' },
  homestay: { top: 'rgba(96,140,88,0.30)', bottom: 'rgba(18,38,22,0.90)' },
  driver: { top: 'rgba(60,112,96,0.30)', bottom: 'rgba(12,32,28,0.90)' },
  shop: { top: 'rgba(110,142,80,0.30)', bottom: 'rgba(22,38,18,0.90)' },
  cafe: { top: 'rgba(84,128,86,0.30)', bottom: 'rgba(16,34,20,0.90)' },
  event: { top: 'rgba(66,120,104,0.30)', bottom: 'rgba(12,30,26,0.90)' },
  biodiversity: { top: 'rgba(90,140,80,0.30)', bottom: 'rgba(18,36,20,0.90)' },
  offbeat: { top: 'rgba(50,110,80,0.30)', bottom: 'rgba(15,30,22,0.92)' },
};

const PHOTO_BASE = '#2C3A2F';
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

export function CategorySheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const counts = useListingCounts(visible);

  // Tagged with where it came from, so the category's back button returns to this sheet.
  const open = (to: string) => {
    onClose();
    router.push(`${to}${to.includes('?') ? '&' : '?'}${FROM_CATEGORIES}` as never);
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
    <View style={[styles.screen, { paddingTop: insets.top }]} pointerEvents="box-none">
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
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
          <View style={styles.headRight}>
            <View style={styles.region}>
              <Txt font="bodySemi" size={11.5} color={colors.textBody}>
                {t('catRegion')}
              </Txt>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={17} color={colors.ink} />
            </Pressable>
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
                  <ArrowUpRight size={15} color="#FFFFFF" weight="bold" />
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

        {/* Offbeat & Hidden Gems section */}
        <Pressable
          accessibilityRole="button"
          onPress={() => open('/category/spot?section=offbeat')}
          style={({ pressed }) => [styles.offbeatCard, pressed && styles.pressed]}
        >
          <Image
            source={{ uri: PHOTOS.offbeat }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(20,50,30,0.3)', 'rgba(10,24,16,0.88)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.offbeatTop}>
            <View style={styles.offbeatPill}>
              <Txt font="bodyBold" size={9.5} color="#FFFFFF" style={{ letterSpacing: 1 }}>
                OFFBEAT
              </Txt>
            </View>
            <View style={styles.arrowCircle}>
              <ArrowUpRight size={16} color="#FFFFFF" weight="bold" />
            </View>
          </View>
          <View>
            <Txt font="displayBlack" size={18} color="#FFFFFF" style={styles.shadow}>
              Quiet villages off the usual route
            </Txt>
            <Txt size={12} color="rgba(255,255,255,0.85)" style={[styles.shadow, { marginTop: 2 }]}>
              Lamahatta, Takdah, Sittong, Chatakpur and more
            </Txt>
          </View>
        </Pressable>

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

const styles = StyleSheet.create({
  // Fills the window beneath the bottom bar, which is painted after it.
  screen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16 },

  head: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 14, paddingHorizontal: 2 },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  eyebrow: { letterSpacing: 1.8, marginBottom: 2 },
  region: {
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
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

  offbeatCard: {
    marginTop: 14,
    height: 140,
    borderRadius: radius.panel,
    overflow: 'hidden',
    padding: 14,
    justifyContent: 'space-between',
    backgroundColor: PHOTO_BASE,
  },
  offbeatTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  offbeatPill: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  arrowCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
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
