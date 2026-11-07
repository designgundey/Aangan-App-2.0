import { Car, House, MagnifyingGlass, SlidersHorizontal, Ticket, X } from 'phosphor-react-native';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useI18n, type StringKey } from '@/i18n';
import { colors, gutter, radius, touch } from '@/theme';

import { Sheet } from '../Sheet';
import { Txt } from '../Txt';

/**
 * The site's category search-and-filter bar
 * (frontend/src/components/CategoryFilterBar.tsx) at phone width: a search
 * field and a Filters button, the category's own quick chips below it, and the
 * active-filter badges under those. Location and sort live in the sheet the
 * button opens — the site keeps them off the bar below `sm` too.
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
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<CategoryFilterState>) => onChange({ ...value, ...patch });
  const active = hasActiveFilters(value);

  return (
    <View>
      <View style={styles.bar}>
        <View style={styles.search}>
          <MagnifyingGlass size={16} color={colors.inkSoft} />
          <TextInput
            value={value.search}
            onChangeText={(search) => set({ search })}
            placeholder={t('filterSearchPlaceholder')}
            placeholderTextColor={colors.inkSoft}
            numberOfLines={1}
            style={styles.input}
            testID="category-search-input"
          />
          {value.search ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('filterClearAll')}
              onPress={() => set({ search: '' })}
            >
              <X size={14} color={colors.inkSoft} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('filterFilters')}
          onPress={() => setOpen(true)}
          testID="category-filter-btn"
          style={({ pressed }) => [styles.filterBtn, pressed && { opacity: 0.7 }]}
        >
          <SlidersHorizontal size={15} color={colors.pine} />
          <Txt font="bodyBold" size={12} color={colors.ink}>
            {t('filterFilters')}
          </Txt>
          {active ? <View style={styles.dot} /> : null}
        </Pressable>
      </View>

      {/* Whichever quick chips this category has. */}
      {/* Board: stays and drivers filter by price. A driver's rate is per trip or day. */}
      {type === 'homestay' || type === 'driver' ? (
        <ChipRow
          icon={<House size={12} color={colors.inkSoft} />}
          label={t('filterMaxRate')}
          testPrefix="filter-price"
          options={[
            { key: 'any', label: t('filterAnyRate'), on: value.maxPrice === undefined },
            ...(type === 'driver' ? [1000, 2500, 5000] : [1500, 3000, 5000]).map((n) => ({
              key: String(n), label: t('filterUnder', { amount: n.toLocaleString('en-IN') }), on: value.maxPrice === n,
            })),
          ]}
          onPick={(key) => set({ maxPrice: key === 'any' ? undefined : Number(key) })}
        />
      ) : null}

      {type === 'driver' ? (
        <ChipRow
          icon={<Car size={12} color={colors.inkSoft} />}
          label={t('filterCabType')}
          testPrefix="filter-cab"
          options={[
            { key: 'all', label: t('filterAllCabs'), on: value.cab === 'all' },
            { key: 'hatchback', label: t('filterHatchback'), on: value.cab === 'hatchback' },
            { key: 'suv', label: t('filterSuv'), on: value.cab === 'suv' },
          ]}
          onPick={(cab) => set({ cab })}
        />
      ) : null}

      {type === 'spot' ? (
        <ChipRow
          icon={<Ticket size={12} color={colors.inkSoft} />}
          label={t('filterEntry')}
          options={[
            { key: 'all', label: t('filterAllSpots'), on: value.entry === 'all' },
            { key: 'free', label: t('filterFreeEntry'), on: value.entry === 'free' },
            { key: 'paid', label: t('filterPaidEntry'), on: value.entry === 'paid' },
          ]}
          onPick={(entry) => set({ entry })}
        />
      ) : null}

      {active ? (
        <View style={styles.badges}>
          <Txt font="bodyBold" size={11} color={colors.inkSoft} style={styles.kicker}>
            {t('filterActive').toUpperCase()}
          </Txt>
          {value.search ? (
            <Badge label={`“${value.search}”`} onClear={() => set({ search: '' })} />
          ) : null}
          {value.location !== ALL_LOCATIONS ? (
            <Badge label={value.location} onClear={() => set({ location: ALL_LOCATIONS })} />
          ) : null}
          {value.maxPrice ? (
            <Badge
              label={t('filterUnder', { amount: value.maxPrice.toLocaleString('en-IN') })}
              onClear={() => set({ maxPrice: undefined })}
            />
          ) : null}
          {value.cab !== 'all' ? (
            <Badge label={value.cab} onClear={() => set({ cab: 'all' })} />
          ) : null}
          {value.entry !== 'all' ? (
            <Badge label={value.entry} onClear={() => set({ entry: 'all' })} />
          ) : null}
          {/* The site counts a non-default sort as an active filter but shows no
              badge for it, so sorting alone leaves the row empty under its own
              heading. One badge, and the row always says what it means. */}
          {value.sort !== 'recommended' ? (
            <Badge
              label={t(SORTS.find((s) => s.id === value.sort)!.label)}
              onClear={() => set({ sort: 'recommended' })}
            />
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => onChange(emptyFilters)}>
            <Txt font="bodyBold" size={12} color={colors.flag}>
              {t('filterClearAll')}
            </Txt>
          </Pressable>
        </View>
      ) : null}

      <Sheet visible={open} onClose={() => setOpen(false)} title={t('filterTitle')}>
        <Txt font="bodyBold" size={11} color={colors.inkSoft} style={styles.kicker}>
          {t('filterLocationHub').toUpperCase()}
        </Txt>
        <View style={styles.options}>
          {HUBS.map((hub) => (
            <Option
              key={hub}
              label={hub}
              on={value.location === hub}
              onPress={() => set({ location: hub })}
            />
          ))}
        </View>

        <Txt
          font="bodyBold"
          size={11}
          color={colors.inkSoft}
          style={[styles.kicker, { marginTop: 18 }]}
        >
          {t('filterSortOrder').toUpperCase()}
        </Txt>
        <View style={styles.options}>
          {SORTS.map((s) => (
            <Option
              key={s.id}
              label={t(s.label)}
              on={value.sort === s.id}
              onPress={() => set({ sort: s.id })}
              testID={`sort-${s.id}`}
            />
          ))}
        </View>

        <View style={styles.sheetActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onChange(emptyFilters);
              setOpen(false);
            }}
            style={({ pressed }) => [styles.reset, pressed && { opacity: 0.7 }]}
          >
            <Txt font="displayBlack" size={14} color={colors.ink}>
              {t('filterReset')}
            </Txt>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setOpen(false)}
            style={({ pressed }) => [styles.apply, pressed && { opacity: 0.85 }]}
          >
            <Txt font="displayBlack" size={14} color="#FFFFFF">
              {t('filterApply')}
            </Txt>
          </Pressable>
        </View>
      </Sheet>
    </View>
  );
}

function ChipRow({
  icon,
  label,
  options,
  onPick,
  testPrefix,
}: {
  icon: React.ReactNode;
  label: string;
  options: { key: string; label: string; on: boolean }[];
  onPick: (key: string) => void;
  testPrefix?: string;
}) {
  return (
    <ScrollView
      horizontal
      accessibilityLabel={label}
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -gutter }}
      contentContainerStyle={styles.chipRow}
    >
      {options.map((o) => (
        <Pressable
          key={o.key}
          testID={testPrefix ? `${testPrefix}-${o.key}` : undefined}
          accessibilityRole="button"
          accessibilityState={{ selected: o.on }}
          onPress={() => onPick(o.key)}
          style={({ pressed }) => [
            styles.chip,
            o.on ? styles.chipOn : styles.chipOff,
            pressed && { opacity: 0.8 },
          ]}
        >
          <Txt font="bodySemi" size={12} color={o.on ? '#FFFFFF' : colors.ink}>
            {o.label}
          </Txt>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Badge({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <View style={styles.badge}>
      <Txt font="bodySemi" size={12} color={colors.ink} numberOfLines={1}>
        {label}
      </Txt>
      <Pressable accessibilityRole="button" accessibilityLabel="Clear" onPress={onClear}>
        <X size={12} color={colors.inkSoft} />
      </Pressable>
    </View>
  );
}

function Option({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        on ? styles.optionOn : styles.optionOff,
        pressed && { opacity: 0.8 },
      ]}
    >
      <Txt font={on ? 'bodyBold' : 'body'} size={13} color={on ? '#FFFFFF' : colors.ink}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.input,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
  },
  input: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 13, padding: 0 },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.input,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
    minHeight: touch,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.flag },

  kicker: { letterSpacing: 1.2 },
  chipRow: { alignItems: 'center', gap: 6, paddingHorizontal: gutter, paddingTop: 12 },
  chipLabel: { flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 2 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, minHeight: touch, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.button, borderColor: colors.button },
  chipOff: { backgroundColor: colors.surface, borderColor: colors.line },

  badges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingTop: 12 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
  },

  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  option: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1, minHeight: touch, justifyContent: 'center' },
  optionOn: { backgroundColor: colors.pine, borderColor: colors.pine },
  optionOff: { backgroundColor: colors.surface, borderColor: colors.line },

  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 22 },
  reset: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
  },
  apply: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.button,
  },
});
