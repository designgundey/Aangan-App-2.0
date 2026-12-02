import {
  CaretLeft,
  CaretRight,
  Car,
  Coffee,
  House,
  Leaf,
  Mountains,
  SquaresFour,
  Storefront,
  Ticket,
  type Icon,
} from 'phosphor-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { type Ag, useAg, useAgStyles } from '@/ag';
import { gutter, radius, touch } from '@/theme';

import { Txt } from '../Txt';

export type FeedTab = { key: string; label: string; count: number };

/** One glyph per feed type, so the pills read as app controls rather than plain text chips. */
const TAB_ICON: Record<string, Icon> = {
  all: SquaresFour,
  homestay: House,
  spot: Mountains,
  cafe: Coffee,
  biodiversity: Leaf,
  driver: Car,
  shop: Storefront,
  event: Ticket,
};

/**
 * The feed's type filter. A horizontal scroller rather than a wrapping row, so
 * it stays one line and the heading below it does not move as the selection
 * changes — as on the site.
 */
export function FeedTabs({
  tabs,
  active,
  onSelect,
}: {
  tabs: FeedTab[];
  active: string;
  onSelect: (key: string) => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  if (tabs.length <= 1) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -gutter }}
      contentContainerStyle={styles.tabs}
    >
      {tabs.map(({ key, label, count }) => {
        const on = key === active;
        const TabIcon = TAB_ICON[key] ?? SquaresFour;
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onSelect(key)}
            style={({ pressed }) => [
              styles.tab,
              on ? styles.tabOn : styles.tabOff,
              pressed && styles.pressed,
            ]}
          >
            <TabIcon size={17} weight={on ? 'fill' : 'regular'} color={on ? c.onR : c.inkStrong} />
            <Txt font="bodyBold" size={14} color={on ? c.onR : c.inkStrong}>
              {label}
            </Txt>
            <View style={[styles.count, on ? styles.countOn : styles.countOff]}>
              <Txt font="displayBlack" size={11} color={on ? c.rPress : c.ink7}>
                {count}
              </Txt>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * Page numbers to render, with `null` standing in for a gap. Everything fits
 * while there are few pages; past that it stays a fixed width by windowing
 * around the current page, so the control never wraps on a phone.
 * `compact` (phones, as on the website): page buttons are 44 wide, so only five
 * fit - past three pages it shows the first, current and last page only.
 */
export function pageWindow(current: number, count: number, compact = false): (number | null)[] {
  if (count <= (compact ? 3 : 7)) return Array.from({ length: count }, (_, i) => i);
  const near = compact ? [current] : [current - 1, current, current + 1];
  const around = near.filter((p) => p > 0 && p < count - 1);
  const pages = Array.from(new Set([0, ...around, count - 1])).sort((a, b) => a - b);
  return pages.flatMap((p, i) => (i > 0 && p - pages[i - 1] > 1 ? [null, p] : [p]));
}

export function FeedPagination({
  page,
  pageCount,
  onGo,
}: {
  page: number;
  pageCount: number;
  onGo: (next: number) => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { width } = useWindowDimensions();
  const compact = width < 640;
  if (pageCount <= 1) return null;

  return (
    <View style={[styles.pager, compact && styles.pagerCompact]}>
      <Arrow dir="prev" disabled={page === 0} onPress={() => onGo(page - 1)} />

      {pageWindow(page, pageCount, compact).map((p, i) =>
        p === null ? (
          <Txt key={`gap-${i}`} color={c.ink7} style={[styles.gap, compact && styles.gapCompact]}>
            …
          </Txt>
        ) : (
          <Pressable
            key={p}
            accessibilityRole="button"
            accessibilityState={{ selected: p === page }}
            onPress={() => onGo(p)}
            style={[styles.page, p === page ? styles.pageOn : styles.pageOff]}
          >
            <Txt font="bodyBold" size={14} color={p === page ? c.onR : c.inkStrong}>
              {p + 1}
            </Txt>
          </Pressable>
        ),
      )}

      <Arrow dir="next" disabled={page >= pageCount - 1} onPress={() => onGo(page + 1)} />
    </View>
  );
}

function Arrow({
  dir,
  disabled,
  onPress,
}: {
  dir: 'prev' | 'next';
  disabled: boolean;
  onPress: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const Icon = dir === 'prev' ? CaretLeft : CaretRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.page, styles.pageOff, disabled && { opacity: 0.4 }]}
    >
      <Icon size={18} color={c.inkStrong} />
    </Pressable>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  // Vertical room so the pills' shadows are not clipped by the scroller.
  tabs: { gap: 10, paddingHorizontal: gutter, paddingTop: 4, paddingBottom: 10 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 14,
    paddingRight: 8,
    height: touch,
    borderRadius: radius.pill,
  },
  // Selected is a solid pine pill with a lifted shadow; the rest are white chips with a soft one.
  tabOn: {
    backgroundColor: c.r,
    shadowColor: c.r,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  tabOff: {
    backgroundColor: c.surface,
    shadowColor: 'black', // a shadow, black in both modes
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  count: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 7,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countOn: { backgroundColor: c.rTint },
  countOff: { backgroundColor: c.soft },

  pager: {
    marginTop: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pagerCompact: { gap: 4 },
  page: {
    width: touch,
    height: touch,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  pageOn: { backgroundColor: c.r, borderColor: c.r },
  pageOff: { backgroundColor: c.surface, borderColor: c.hairline },
  gap: { width: 24, textAlign: 'center' },
  gapCompact: { width: 16 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.96 }] },
});
