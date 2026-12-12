import type { TextInputInstance } from 'react-native';
import React, { useState } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';

import { AgText, Box, Button, Chip, Chips, RoundAction, SearchPill, useAg } from '@/ag';
import { useI18n, type StringKey } from '@/i18n';
import { REGION_HUBS } from '@/lib/discoveryFilters';

/**
 * The website's category search-and-filter bar (frontend/src/components/CategoryFilterBar.tsx): the
 * search pill with the filter and voice buttons beside it, and under them the filter panel the
 * filter button opens: Where (Anywhere, My location, a town), what the page adds (`children`: how
 * far, guests), the price cap, cab type, entry, sort, then Show N results and Clear filters.
 * The filters that are on are listed by the page itself, under the bar.
 */

export type SortOrder = 'recommended' | 'price_asc' | 'price_desc' | 'name_asc';

export const ALL_LOCATIONS = 'All locations';

const SORTS: { id: SortOrder; label: StringKey }[] = [
  { id: 'recommended', label: 'sortRecommended' },
  { id: 'price_asc', label: 'sortPriceAsc' },
  { id: 'price_desc', label: 'sortPriceDesc' },
  { id: 'name_asc', label: 'sortNameAsc' },
];

export type CategoryFiltersProps = {
  type: string;
  search: string;
  onSearch: (v: string) => void;
  inputRef?: React.Ref<TextInputInstance>;
  /** The round mic (MicButton), when this phone can listen. */
  mic?: React.ReactNode;
  location: string;
  onLocation: (v: string) => void;
  sort: SortOrder;
  onSort: (v: SortOrder) => void;
  maxPrice?: number;
  onMaxPrice: (v: number | undefined) => void;
  cab: string;
  onCab: (v: string) => void;
  entry: string;
  onEntry: (v: string) => void;
  onReset: () => void;
  totalCount: number;
  /** Filters the page owns are on (My location, guests, kind, delivers). */
  extraActive?: boolean;
  nearSlot?: React.ReactNode;
  nearError?: string;
  nearOn?: boolean;
  onNearOff?: () => void;
  children?: React.ReactNode;
};

export function CategoryFilters({
  type, search, onSearch, inputRef, mic, location, onLocation, sort, onSort, maxPrice, onMaxPrice, cab, onCab,
  entry, onEntry, onReset, totalCount, extraActive, nearSlot, nearError, nearOn, onNearOff, children,
}: CategoryFiltersProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const town = location !== ALL_LOCATIONS ? location : '';
  const filtersOn = !!town || sort !== 'recommended' || (maxPrice !== undefined && maxPrice > 0) || cab !== 'all' || entry !== 'all' || !!extraActive;
  // Board: stays and drivers filter by price. A driver's rate is per trip or day.
  const caps = type === 'driver' ? [1000, 2500, 5000] : [1500, 3000, 5000];

  return (
    <View style={{ gap: 12 }} testID="category-filter-bar">
      <SearchPill
        value={search}
        onChange={onSearch}
        onSubmit={() => {}}
        placeholder={t('filterSearchPlaceholder')}
        inputRef={inputRef}
        testID="category-search-input"
        actions={(
          <>
            <RoundAction icon="filter" label={t('d3Filter')} on={open || filtersOn} onPress={() => setOpen((v) => !v)} testID="category-filter-open" />
            {mic}
          </>
        )}
      />

      {open ? (
        <Box style={{ gap: 16 }} testID="category-filter-panel">
          <FGroup legend={t('dxWhere')}>
            <Chip label={t('d3Anywhere')} on={!town && !nearOn} onPress={() => { onLocation(ALL_LOCATIONS); onNearOff?.(); }} testID="category-anywhere" />
            {nearSlot}
          </FGroup>
          <FGroup legend={t('dxPickTown')} wrap>
            {/* A town and My location are two answers to one question: picking one drops the other. */}
            {REGION_HUBS.map((hub) => (
              <Chip key={hub} label={hub} on={town === hub}
                onPress={() => { onLocation(town === hub ? ALL_LOCATIONS : hub); if (town !== hub) onNearOff?.(); }}
                testID={`category-town-${hub}`} />
            ))}
          </FGroup>
          {nearError ? <AgText variant="error" accessibilityRole="alert" testID="near-me-error">{nearError}</AgText> : null}

          {children}

          {type === 'homestay' || type === 'driver' ? (
            <FGroup legend={t('filterMaxRate')}>
              {[undefined, ...caps].map((n) => (
                <Chip key={String(n ?? 'any')} label={n === undefined ? t('filterAnyRate') : t('filterUnder', { amount: n.toLocaleString('en-IN') })}
                  on={maxPrice === n} onPress={() => onMaxPrice(n)} testID={`filter-price-${n ?? 'any'}`} />
              ))}
            </FGroup>
          ) : null}

          {type === 'driver' ? (
            <FGroup legend={t('filterCabType')}>
              {[['all', t('filterAllCabs')], ['hatchback', t('filterHatchback')], ['suv', t('filterSuv')]].map(([key, label]) => (
                <Chip key={key} label={label} on={cab === key} onPress={() => onCab(key)} testID={`filter-cab-${key}`} />
              ))}
            </FGroup>
          ) : null}

          {type === 'spot' ? (
            <FGroup legend={t('filterEntry')}>
              {[['all', t('filterAllSpots')], ['free', t('filterFreeEntry')], ['paid', t('filterPaidEntry')]].map(([key, label]) => (
                <Chip key={key} label={label} on={entry === key} onPress={() => onEntry(key)} testID={`filter-entry-${key}`} />
              ))}
            </FGroup>
          ) : null}

          <FGroup legend={t('dxSortBy')} wrap>
            {SORTS.map((x) => <Chip key={x.id} label={t(x.label)} on={sort === x.id} onPress={() => onSort(x.id)} testID={`category-sort-${x.id}`} />)}
          </FGroup>

          <View style={styles.go}>
            <Button variant="primary" icon="search" label={totalCount === 1 ? t('dxShowOne') : t('dxShowN', { count: totalCount })}
              onPress={() => setOpen(false)} testID="category-filter-apply" />
            {filtersOn ? <Button variant="text" label={t('agClearFilters')} onPress={onReset} testID="category-reset-btn" /> : null}
          </View>
        </Box>
      ) : null}
    </View>
  );
}

/** One labelled question and its answers as chips (the website's FGroup). */
export function FGroup({ legend, wrap, children, testID }: { legend: string; wrap?: boolean; children: React.ReactNode; testID?: string }) {
  const { c } = useAg();
  return (
    <View style={{ gap: 8 }} accessibilityLabel={legend} testID={testID}>
      <AgText variant="eyebrow" color={c.inkMuted}>{legend}</AgText>
      <Chips scroll={!wrap}>{children}</Chips>
    </View>
  );
}

const styles = StyleSheet.create({
  go: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
});
