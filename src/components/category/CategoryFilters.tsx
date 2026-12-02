import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Button, Chip, Chips, Icon, RoundAction, SearchPill, useAg } from '@/ag';
import { useI18n, type StringKey } from '@/i18n';

/**
 * The site's category search-and-filter bar
 * (frontend/src/components/CategoryFilterBar.tsx) at phone width, in the Aangan 2.0 look: the white
 * search pill and the round Filters button, the category's own quick chips in labelled groups, and
 * the filters that are on as chips to take off. Location and sort live in the sheet the button opens,
 * as the website keeps them off the bar on a phone.
 */

export type SortOrder = 'recommended' | 'price_asc' | 'price_desc' | 'name_asc';

export type CategoryFilterState = {
  search: string;
  location: string;
  sort: SortOrder;
  maxPrice?: number;
  cab: string;
  entry: string;
};

export const ALL_LOCATIONS = 'All locations';

export const emptyFilters: CategoryFilterState = {
  search: '',
  location: ALL_LOCATIONS,
  sort: 'recommended',
  maxPrice: undefined,
  cab: 'all',
  entry: 'all',
};

/** The hubs the site offers, in its order. */
const HUBS = [
  ALL_LOCATIONS,
  'Darjeeling',
  'Ghum',
  'Kurseong',
  'Kalimpong',
  'Mirik',
  'Siliguri',
  'Bagdogra',
  'Sittong',
  'Lamahatta',
  'Takdah',
  'Lepchajagat',
];

const SORTS: { id: SortOrder; label: StringKey }[] = [
  { id: 'recommended', label: 'sortRecommended' },
  { id: 'price_asc', label: 'sortPriceAsc' },
  { id: 'price_desc', label: 'sortPriceDesc' },
  { id: 'name_asc', label: 'sortNameAsc' },
];

export function hasActiveFilters(f: CategoryFilterState): boolean {
  return (
    !!f.search ||
    f.location !== ALL_LOCATIONS ||
    f.maxPrice !== undefined ||
    f.cab !== 'all' ||
    f.entry !== 'all' ||
    f.sort !== 'recommended'
  );
}

export function CategoryFilters({
  type,
  value,
  onChange,
}: {
  type: string;
  value: CategoryFilterState;
  onChange: (next: CategoryFilterState) => void;
}) {
  const { t } = useI18n();
  const { c } = useAg();
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<CategoryFilterState>) => onChange({ ...value, ...patch });
  const active = hasActiveFilters(value);

  // The filters that are on, each a chip that takes it off (the website's "Filters on" row).
  const applied = [
    value.location !== ALL_LOCATIONS && { k: 'loc', label: value.location, off: () => set({ location: ALL_LOCATIONS }) },
    !!value.maxPrice && { k: 'max', label: t('filterUnder', { amount: value.maxPrice.toLocaleString('en-IN') }), off: () => set({ maxPrice: undefined }) },
    value.cab !== 'all' && { k: 'cab', label: value.cab === 'suv' ? t('filterSuv') : t('filterHatchback'), off: () => set({ cab: 'all' }) },
    value.entry !== 'all' && { k: 'entry', label: value.entry === 'free' ? t('filterFreeEntry') : t('filterPaidEntry'), off: () => set({ entry: 'all' }) },
    value.sort !== 'recommended' && { k: 'sort', label: t(SORTS.find((x) => x.id === value.sort)!.label), off: () => set({ sort: 'recommended' }) },
  ].filter(Boolean) as { k: string; label: string; off: () => void }[];

  return (
    <View style={{ gap: 12 }}>
      <SearchPill
        value={value.search}
        onChange={(search) => set({ search })}
        onSubmit={() => {}}
        placeholder={t('filterSearchPlaceholder')}
        testID="category-search-input"
        actions={<RoundAction icon="filter" label={t('filterFilters')} on={active} onPress={() => setOpen(true)} testID="category-filter-btn" />}
      />

      {/* Board: stays and drivers filter by price. A driver's rate is per trip or day. */}
      {type === 'homestay' || type === 'driver' ? (
        <FGroup legend={t('filterMaxRate')}>
          {[{ key: 'any', label: t('filterAnyRate'), on: value.maxPrice === undefined },
            ...(type === 'driver' ? [1000, 2500, 5000] : [1500, 3000, 5000]).map((n) => ({
              key: String(n), label: t('filterUnder', { amount: n.toLocaleString('en-IN') }), on: value.maxPrice === n,
            }))].map((o) => (
            <Chip key={o.key} label={o.label} on={o.on} onPress={() => set({ maxPrice: o.key === 'any' ? undefined : Number(o.key) })} testID={`filter-price-${o.key}`} />
          ))}
        </FGroup>
      ) : null}

      {type === 'driver' ? (
        <FGroup legend={t('filterCabType')}>
          {[['all', t('filterAllCabs')], ['hatchback', t('filterHatchback')], ['suv', t('filterSuv')]].map(([key, label]) => (
            <Chip key={key} label={label} on={value.cab === key} onPress={() => set({ cab: key })} testID={`filter-cab-${key}`} />
          ))}
        </FGroup>
      ) : null}

      {type === 'spot' ? (
        <FGroup legend={t('filterEntry')}>
          {[['all', t('filterAllSpots')], ['free', t('filterFreeEntry')], ['paid', t('filterPaidEntry')]].map(([key, label]) => (
            <Chip key={key} label={label} on={value.entry === key} onPress={() => set({ entry: key })} />
          ))}
        </FGroup>
      ) : null}

      {applied.length ? (
        <View style={styles.applied}>
          <Chips scroll style={{ flex: 1 }}>
            {applied.map((a) => (
              <Chip key={a.k} label={a.label} on icon={<Icon name="close" size={12} color={c.onR} />} onPress={a.off} testID={`applied-${a.k}`} />
            ))}
          </Chips>
          <Button variant="text" label={t('filterClearAll')} onPress={() => onChange({ ...emptyFilters, search: value.search })} testID="category-clear-filters" />
        </View>
      ) : null}

      <AgSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={t('filterTitle')}
        footer={(
          <View style={styles.sheetActions}>
            <Button label={t('filterReset')} center style={{ flex: 1 }} onPress={() => { onChange(emptyFilters); setOpen(false); }} />
            <Button variant="primary" label={t('filterApply')} center style={{ flex: 1 }} onPress={() => setOpen(false)} />
          </View>
        )}
      >
        <View style={{ gap: 18 }}>
          <FGroup legend={t('filterLocationHub')} wrap>
            {HUBS.map((hub) => <Chip key={hub} label={hub} on={value.location === hub} onPress={() => set({ location: hub })} />)}
          </FGroup>
          <FGroup legend={t('filterSortOrder')} wrap>
            {SORTS.map((x) => <Chip key={x.id} label={t(x.label)} on={value.sort === x.id} onPress={() => set({ sort: x.id })} testID={`sort-${x.id}`} />)}
          </FGroup>
        </View>
      </AgSheet>
    </View>
  );
}

/** One labelled question and its answers as chips (the website's .ag-home-fgroup). */
function FGroup({ legend, wrap, children }: { legend: string; wrap?: boolean; children: React.ReactNode }) {
  const { c } = useAg();
  return (
    <View style={{ gap: 8 }} accessibilityLabel={legend}>
      <AgText variant="eyebrow" color={c.inkMuted}>{legend}</AgText>
      <Chips scroll={!wrap}>{children}</Chips>
    </View>
  );
}

const styles = StyleSheet.create({
  applied: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sheetActions: { flexDirection: 'row', gap: 10 },
});
