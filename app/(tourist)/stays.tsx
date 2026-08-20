import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import {
  Body,
  FilterPanel,
  PrimaryButton,
  Screen,
  SearchWidget,
  SecondaryButton,
  Sheet,
  StayCard,
  Touch,
  Txt,
} from '@/components';
import { useStays } from '@/data/useStays';
import {
  SORTS,
  applyFilters,
  countActiveFilters,
  defaultFilters,
  filtersFromParams,
  queryFromParams,
  toSearchParams,
  type Filters,
  type SearchQuery,
  type SortId,
} from '@/data/search';
import { useI18n } from '@/i18n';
import { colors, radius, useLayout } from '@/theme';

/** 03 · STAYS — SEARCH RESULTS */
export default function StaysScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useLocalSearchParams();
  const { gutter, isWide, isDesktop } = useLayout();

  // The search and its filters live in the URL, so a result set can be linked,
  // refreshed and shared — the thing that makes this a website and not just an
  // app in a browser tab.
  const query = useMemo(() => queryFromParams(params), [params]);
  const filters = useMemo(() => filtersFromParams(params), [params]);

  const [sheet, setSheet] = useState<'filters' | 'sort' | null>(null);
  // The phone sheet edits a draft so "Apply" is a real commit, not live-filtering.
  const [draft, setDraft] = useState<Filters>(filters);

  // The destination goes to the server; price, amenities and rating stay client-side because
  // they are properties of a derived rate, which the listings feed knows nothing about.
  const { stays, loading, error, reload } = useStays(query.dest || undefined);
  const results = useMemo(() => applyFilters(stays, query, filters), [stays, query, filters]);
  const activeCount = countActiveFilters(filters);

  const push = (q: SearchQuery, f: Filters) =>
    router.setParams(Object.fromEntries(new URLSearchParams(toSearchParams(q, f))));

  const applyFilterChange = (next: Filters) => push(query, next);
  const setSort = (sort: SortId) => {
    push(query, { ...filters, sort });
    setSheet(null);
  };
  const clearAll = () => push(query, defaultFilters());

  const sortLabel = SORTS.find((s) => s.id === filters.sort)?.label ?? SORTS[0].label;

  const header = (
    <View style={{ gap: 11 }}>
      <SearchWidget
        query={query}
        variant={isWide ? 'full' : 'bar'}
        onSearch={(next) => push(next, filters)}
      />

      <View style={styles.controls}>
        <Txt size={12.5} color={colors.textMuted} style={{ flex: 1 }}>
          {t('staysResultCount', { count: results.length, dest: query.dest })}
        </Txt>

        {isDesktop ? (
          <View style={styles.sortRow}>
            <Txt size={12} color={colors.textFaint}>
              {t('sortBy')}
            </Txt>
            {SORTS.map((s) => (
              <Touch
                key={s.id}
                accessibilityRole="button"
                accessibilityState={{ selected: filters.sort === s.id }}
                accessibilityLabel={s.label}
                onPress={() => setSort(s.id)}
                style={[styles.sortChip, filters.sort === s.id && styles.sortChipOn]}
              >
                <Txt
                  font={filters.sort === s.id ? 'bodyBold' : 'bodySemi'}
                  size={11.5}
                  color={filters.sort === s.id ? colors.cream : colors.textBody}
                >
                  {s.label}
                </Txt>
              </Touch>
            ))}
          </View>
        ) : (
          <View style={styles.mobileControls}>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={t('sortBy')}
              onPress={() => setSheet('sort')}
              style={styles.ctrlBtn}
            >
              <Txt font="bodySemi" size={12} color={colors.textBody}>
                ⇅ {sortLabel}
              </Txt>
            </Touch>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={t('filters')}
              onPress={() => {
                setDraft(filters);
                setSheet('filters');
              }}
              style={[styles.ctrlBtn, activeCount > 0 && styles.ctrlBtnOn]}
            >
              <Txt
                font="bodySemi"
                size={12}
                color={activeCount > 0 ? colors.cream : colors.textBody}
              >
                ☰ {t('filters')}
                {activeCount > 0 ? ` · ${activeCount}` : ''}
              </Txt>
            </Touch>
          </View>
        )}
      </View>
    </View>
  );

  // Three distinct states, never conflated: still loading, the server failed,
  // or the search genuinely matched nothing.
  const status =
    loading ? (
      <View style={styles.empty}>
        <ActivityIndicator color={colors.green} />
        <Txt size={12.5} color={colors.textMuted} center style={{ marginTop: 12 }}>
          {t('loadingStays')}
        </Txt>
      </View>
    ) : error ? (
      <View style={styles.empty}>
        <Txt size={30} center>
          📡
        </Txt>
        <Txt font="displayBold" size={16} center style={{ marginTop: 10 }}>
          {t('offlineTitle')}
        </Txt>
        <Txt size={12.5} color={colors.textMuted} center style={{ marginTop: 4 }}>
          {error}
        </Txt>
        <SecondaryButton
          label={t('retry')}
          onPress={reload}
          style={{ marginTop: 14, paddingHorizontal: 20 }}
        />
      </View>
    ) : (
      <View style={styles.empty}>
        <Txt size={30} center>
          🏔
        </Txt>
        <Txt font="displayBold" size={16} center style={{ marginTop: 10 }}>
          {t('noResultsTitle')}
        </Txt>
        <Txt size={12.5} color={colors.textMuted} center style={{ marginTop: 4 }}>
          {t('noResultsBody')}
        </Txt>
        {activeCount > 0 ? (
          <SecondaryButton
            label={t('clearFilters')}
            onPress={clearAll}
            style={{ marginTop: 14, paddingHorizontal: 20 }}
          />
        ) : null}
      </View>
    );

  /* ── Desktop: sidebar + grid ───────────────────────────────────────────── */

  if (isDesktop) {
    return (
      <Screen>
        <Body bottomPad={40} contentContainerStyle={{ paddingTop: 18, gap: 16 }}>
          {header}

          <View style={styles.split}>
            <View style={styles.sidebar}>
              <View style={styles.sidebarHead}>
                <Txt font="displayBold" size={15} style={{ flex: 1 }}>
                  {t('filters')}
                </Txt>
                {activeCount > 0 ? (
                  <Touch accessibilityRole="button" onPress={clearAll}>
                    <Txt font="bodySemi" size={12} color={colors.green}>
                      {t('clear')}
                    </Txt>
                  </Touch>
                ) : null}
              </View>
              <FilterPanel value={filters} onChange={applyFilterChange} />
            </View>

            <View style={styles.grid}>
              {results.length === 0
                ? status
                : results.map((stay) => (
                    <View key={stay.id} style={styles.gridItem}>
                      <StayCard stay={stay} query={query} filters={filters} layout="tile" />
                    </View>
                  ))}
            </View>
          </View>
        </Body>
      </Screen>
    );
  }

  /* ── Phone & tablet: list + filter sheet ───────────────────────────────── */

  return (
    <Screen>
      <View style={{ paddingHorizontal: gutter, paddingTop: 12 }}>{header}</View>

      <Body bottomPad={24} contentContainerStyle={{ gap: 12, paddingTop: 12 }}>
        {results.length === 0
          ? status
          : results.map((stay) => (
              <StayCard
                key={stay.id}
                stay={stay}
                query={query}
                filters={filters}
                layout={isWide ? 'tile' : 'row'}
              />
            ))}
      </Body>

      <Sheet
        visible={sheet === 'sort'}
        onClose={() => setSheet(null)}
        title={t('sortBy')}
      >
        <View style={{ gap: 6, paddingTop: 8 }}>
          {SORTS.map((s) => (
            <Touch
              key={s.id}
              accessibilityRole="button"
              accessibilityState={{ selected: filters.sort === s.id }}
              accessibilityLabel={s.label}
              onPress={() => setSort(s.id)}
              style={[styles.sortRowItem, filters.sort === s.id && styles.sortRowItemOn]}
            >
              <Txt font={filters.sort === s.id ? 'bodyBold' : 'body'} size={13.5} style={{ flex: 1 }}>
                {s.label}
              </Txt>
              {filters.sort === s.id ? (
                <Txt font="bodyBold" size={14} color={colors.green}>
                  ✓
                </Txt>
              ) : null}
            </Touch>
          ))}
        </View>
      </Sheet>

      <Sheet
        visible={sheet === 'filters'}
        onClose={() => setSheet(null)}
        title={t('filters')}
        footer={
          <View style={styles.sheetFooter}>
            <SecondaryButton
              label={t('clear')}
              onPress={() => setDraft(defaultFilters())}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              label={t('applyFilters', {
                count: applyFilters(stays, query, draft).length,
              })}
              onPress={() => {
                applyFilterChange(draft);
                setSheet(null);
              }}
              style={{ flex: 1.6 }}
            />
          </View>
        }
      >
        <ScrollView showsVerticalScrollIndicator={false} style={{ paddingTop: 8 }}>
          <FilterPanel value={draft} onChange={setDraft} />
        </ScrollView>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  mobileControls: { flexDirection: 'row', gap: 8 },
  ctrlBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.chip,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  ctrlBtnOn: { backgroundColor: colors.green, borderColor: colors.green },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  sortChip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.chip,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  sortChipOn: { backgroundColor: colors.green, borderColor: colors.green },
  sortRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.cardXs,
    paddingHorizontal: 14,
    paddingVertical: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sortRowItemOn: { borderColor: colors.green, backgroundColor: colors.greenTint },
  split: { flexDirection: 'row', gap: 26, alignItems: 'flex-start' },
  sidebar: {
    width: 240,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: 18,
  },
  sidebarHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  grid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  // Flexible tiles so the grid fills the column at any window width rather
  // than leaving a ragged gutter at fixed card widths.
  gridItem: { flexGrow: 1, flexBasis: 280, minWidth: 250, maxWidth: 420 },
  sheetFooter: { flexDirection: 'row', gap: 10 },
  empty: { paddingVertical: 60, alignItems: 'center', width: '100%' },
});
