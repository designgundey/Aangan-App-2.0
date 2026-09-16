import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import {
  ArrowUpRight,
  Car,
  Coffee,
  Confetti,
  House,
  Leaf,
  Mountains,
  Storefront,
  X,
  type IconProps,
} from 'phosphor-react-native';
import React, { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
 * sibling painted before the bar reproduces that stacking.
 */

/** The one saturated tile in the grid, and the accent behind every icon badge. */
const OLIVE = '#5C7006';
const TILE_BORDER = '#E4E7CF';
/**
 * Pale tea-green washing off to white. The direction alternates per tile so the
 * grid reads as eight cards catching the light rather than one sheet of colour
 * sliced into rectangles.
 */
const TILE_WASH: readonly [string, string, string] = ['#EDF0D8', '#F7F9EE', '#FFFFFF'];
const DIAGONAL = [
  { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } }, // to bottom-right
  { start: { x: 0, y: 1 }, end: { x: 1, y: 0 } }, // to top-right
];

type Category = { key: string; to: string; label: StringKey; Icon: React.ComponentType<IconProps> };

/** The seven top-level categories, in the site's order. */
const CATEGORIES: Category[] = [
  { key: 'spot', to: '/category/spot', label: 'navSpots', Icon: Mountains },
  { key: 'homestay', to: '/category/homestay', label: 'navHomestays', Icon: House },
  { key: 'driver', to: '/category/driver', label: 'navDrivers', Icon: Car },
  { key: 'shop', to: '/category/shop', label: 'navShops', Icon: Storefront },
  { key: 'cafe', to: '/category/cafe', label: 'navCafes', Icon: Coffee },
  { key: 'event', to: '/category/event', label: 'navEvents', Icon: Confetti },
  { key: 'biodiversity', to: '/category/biodiversity', label: 'navBiodiversity', Icon: Leaf },
];

/** The browse-all card. Sits seventh, between Events and Biodiversity. */
const BROWSE_ALL = { key: 'all', to: '/category/all', label: 'navAllListings' as StringKey };

export function CategorySheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  const open = (to: string) => {
    onClose();
    router.push(to as never);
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

  // Six tiles, then the browse-all card, then biodiversity last — so the
  // trailing row is always full and never reads as a gap.
  const tiles: (Category | typeof BROWSE_ALL)[] = [
    ...CATEGORIES.slice(0, 6),
    BROWSE_ALL,
    ...CATEGORIES.slice(6),
  ];
  // Two per row. Rows share the height left under the header, as the site's
  // `auto-rows-[minmax(6.5rem,1fr)]` does, so the grid fills the sheet.
  const rows = Array.from({ length: Math.ceil(tiles.length / 2) }, (_, i) =>
    tiles.slice(i * 2, i * 2 + 2),
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Txt font="displayBlack" size={11} color={colors.flag} style={styles.eyebrow}>
              {t('navDiscover').toUpperCase()}
            </Txt>
            <Txt font="displayBlack" size={24} color={colors.ink}>
              {t('navCategories')}
            </Txt>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={onClose}
            style={({ pressed }) => [styles.close, pressed && { backgroundColor: colors.mist }]}
          >
            <X size={22} color={colors.ink} />
          </Pressable>
        </View>

        <View
          style={[styles.grid, { paddingBottom: bottomNavH + Math.max(insets.bottom, 10) + 12 }]}
        >
          {rows.map((row, r) => (
            <View key={r} style={styles.row}>
              {row.map((tile, c) =>
                !('Icon' in tile) ? (
                  // Everything, unfiltered — the one tile that is not a category.
                  // Same wrapper-plus-inner shape as `Tile`, so both sit on
                  // identical geometry and the row splits evenly.
                  <Pressable
                    key="all"
                    accessibilityRole="button"
                    onPress={() => open(BROWSE_ALL.to)}
                    style={({ pressed }) => [styles.tileWrap, pressed && styles.pressed]}
                  >
                    <View style={[styles.tile, styles.tileSolid]}>
                      <Txt font="displayBold" size={15} color="#FFFFFF">
                        {t(BROWSE_ALL.label)}
                      </Txt>
                      <View style={[styles.badge, styles.badgeOnSolid]}>
                        <ArrowUpRight size={18} weight="bold" color="#FFFFFF" />
                      </View>
                    </View>
                  </Pressable>
                ) : (
                  <Tile
                    key={tile.key}
                    category={tile}
                    index={r * 2 + c}
                    active={pathname === tile.to}
                    onPress={() => open(tile.to)}
                    label={t(tile.label)}
                  />
                ),
              )}
            </View>
          ))}
        </View>
      </View>
  );
}

function Tile({
  category,
  index,
  active,
  onPress,
  label,
}: {
  category: Category;
  index: number;
  active: boolean;
  onPress: () => void;
  label: string;
}) {
  const { Icon } = category;
  const dir = DIAGONAL[index % 2];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.tileWrap, pressed && styles.pressed]}
    >
      <LinearGradient
        colors={TILE_WASH}
        start={dir.start}
        end={dir.end}
        style={[
          styles.tile,
          { borderColor: active ? OLIVE : TILE_BORDER, borderWidth: active ? 2 : 1 },
        ]}
      >
        <Txt font="displayBold" size={15} color={colors.ink}>
          {label}
        </Txt>
        <View style={styles.badge}>
          <Icon size={18} color="#FFFFFF" />
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Fills the window beneath the bottom bar, which is painted after it.
  screen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.bg },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  eyebrow: { letterSpacing: 1.6, marginBottom: 2 },
  close: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },

  // Takes the height left under the header and shares it between the rows.
  grid: { flex: 1, gap: 12, paddingHorizontal: 16 },
  row: { flex: 1, flexDirection: 'row', gap: 12, minHeight: 104 },
  tileWrap: { flex: 1 },
  tile: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: radius.panel,
    padding: 16,
  },
  tileSolid: {
    backgroundColor: OLIVE,
    borderWidth: 0,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: OLIVE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOnSolid: { backgroundColor: 'rgba(255,255,255,0.25)' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
