import { CaretLeft, CaretRight } from 'phosphor-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, gutter, radius } from '@/theme';

import { Txt } from '../Txt';

export type FeedTab = { key: string; label: string; count: number };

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
            <Txt font="bodyBold" size={14} color={on ? colors.pine : colors.inkSoft}>
              {label}
            </Txt>
            <Txt
              font="displayBlack"
              size={11}
              color={on ? 'rgba(44,94,59,0.65)' : 'rgba(75,92,85,0.6)'}
            >
              {count}
            </Txt>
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
 */
export function pageWindow(current: number, count: number): (number | null)[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i);
  const around = [current - 1, current, current + 1].filter((p) => p > 0 && p < count - 1);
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
  if (pageCount <= 1) return null;

  return (
    <View style={styles.pager}>
      <Arrow dir="prev" disabled={page === 0} onPress={() => onGo(page - 1)} />

      {pageWindow(page, pageCount).map((p, i) =>
        p === null ? (
          <Txt key={`gap-${i}`} color={colors.inkSoft} style={styles.gap}>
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
            <Txt font="bodyBold" size={14} color={p === page ? '#FFFFFF' : colors.ink}>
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
  const Icon = dir === 'prev' ? CaretLeft : CaretRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.page, styles.pageOff, disabled && { opacity: 0.4 }]}
    >
      <Icon size={18} color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabs: { gap: 8, paddingHorizontal: gutter, paddingBottom: 4 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  // Tints rather than solid fills: the selected pill is a light wash of pine, not a block of it.
  tabOn: { backgroundColor: 'rgba(44,94,59,0.12)', borderColor: 'rgba(44,94,59,0.35)' },
  tabOff: { backgroundColor: 'rgba(255,255,255,0.55)', borderColor: 'rgba(20,32,26,0.07)' },

  pager: {
    marginTop: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  page: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  pageOn: { backgroundColor: colors.pine, borderColor: colors.pine },
  pageOff: { backgroundColor: colors.surface, borderColor: colors.line },
  gap: { width: 24, textAlign: 'center' },
  pressed: { opacity: 0.85 },
});
