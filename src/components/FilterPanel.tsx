import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AMENITIES, type AmenityId, type PropertyType } from '@/data/content';
import { PRICE_CEIL, PRICE_FLOOR, inr, type Filters } from '@/data/search';
import { useI18n } from '@/i18n';
import { colors } from '@/theme';

import { Slab, Txt } from './Txt';
import { Touch } from './ui';

const PRICE_BANDS: { label: string; min: number; max: number }[] = [
  { label: 'Under ₹1,000', min: 0, max: 1000 },
  { label: '₹1,000 – ₹2,000', min: 1000, max: 2000 },
  { label: '₹2,000 – ₹3,500', min: 2000, max: 3500 },
  { label: '₹3,500+', min: 3500, max: PRICE_CEIL },
];

const TYPES: { id: PropertyType; label: string }[] = [
  { id: 'homestay', label: 'Homestay' },
  { id: 'hostel', label: 'Hostel' },
  { id: 'boutique', label: 'Boutique' },
];

const RATINGS = [4.5, 4.0, 3.5];

/**
 * The filter set, shared by the desktop sidebar and the phone filter sheet so
 * both surfaces can never drift apart.
 */
export function FilterPanel({
  value,
  onChange,
}: {
  value: Filters;
  onChange: (next: Filters) => void;
}) {
  const { t } = useI18n();
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch });

  const toggleAmenity = (id: AmenityId) =>
    set({
      amenities: value.amenities.includes(id)
        ? value.amenities.filter((a) => a !== id)
        : [...value.amenities, id],
    });

  const toggleType = (id: PropertyType) =>
    set({
      propertyTypes: value.propertyTypes.includes(id)
        ? value.propertyTypes.filter((p) => p !== id)
        : [...value.propertyTypes, id],
    });

  return (
    <View style={{ gap: 18 }}>
      <Group label={t('filterPrice')}>
        {PRICE_BANDS.map((band) => {
          const active = value.minPrice === band.min && value.maxPrice === band.max;
          return (
            <CheckRow
              key={band.label}
              label={band.label}
              active={active}
              onPress={() =>
                set(
                  active
                    ? { minPrice: PRICE_FLOOR, maxPrice: PRICE_CEIL }
                    : { minPrice: band.min, maxPrice: band.max }
                )
              }
            />
          );
        })}
      </Group>

      <Group label={t('filterBooking')}>
        <CheckRow
          label={t('filterFreeCancel')}
          active={value.freeCancel}
          onPress={() => set({ freeCancel: !value.freeCancel })}
        />
        <CheckRow
          label={t('filterInstant')}
          active={value.instantOnly}
          onPress={() => set({ instantOnly: !value.instantOnly })}
        />
      </Group>

      <Group label={t('filterPropertyType')}>
        {TYPES.map((type) => (
          <CheckRow
            key={type.id}
            label={type.label}
            active={value.propertyTypes.includes(type.id)}
            onPress={() => toggleType(type.id)}
          />
        ))}
      </Group>

      <Group label={t('filterRatingGroup')}>
        {RATINGS.map((r) => (
          <CheckRow
            key={r}
            label={`★ ${r.toFixed(1)} ${t('andAbove')}`}
            active={value.minRating === r}
            onPress={() => set({ minRating: value.minRating === r ? 0 : r })}
          />
        ))}
      </Group>

      <Group label={t('filterAmenities')}>
        {AMENITIES.map((a) => (
          <CheckRow
            key={a.id}
            label={`${a.icon}  ${a.label}`}
            active={value.amenities.includes(a.id)}
            onPress={() => toggleAmenity(a.id)}
          />
        ))}
      </Group>
    </View>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View>
      <Slab style={{ marginBottom: 9 }}>{label}</Slab>
      <View style={{ gap: 3 }}>{children}</View>
    </View>
  );
}

function CheckRow({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Touch
      accessibilityRole="checkbox"
      accessibilityState={{ checked: active }}
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.row}
    >
      <View style={[styles.box, active && styles.boxOn]}>
        {active ? (
          <Txt font="bodyBold" size={11} color={colors.cream}>
            ✓
          </Txt>
        ) : null}
      </View>
      <Txt font={active ? 'bodySemi' : 'body'} size={13} style={{ flex: 1 }}>
        {label}
      </Txt>
    </Touch>
  );
}

/** Summary line for the applied price band, used by the results header. */
export function priceBandLabel(f: Filters): string | null {
  if (f.minPrice === PRICE_FLOOR && f.maxPrice === PRICE_CEIL) return null;
  return `${inr(f.minPrice)} – ${f.maxPrice >= PRICE_CEIL ? `${inr(PRICE_CEIL)}+` : inr(f.maxPrice)}`;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  box: {
    width: 19,
    height: 19,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.green, borderColor: colors.green },
});
