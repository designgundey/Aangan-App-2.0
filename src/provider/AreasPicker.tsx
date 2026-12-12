import { MagnifyingGlass } from 'phosphor-react-native/src/icons/MagnifyingGlass';
import { MapPin } from 'phosphor-react-native/src/icons/MapPin';
import { Plus } from 'phosphor-react-native/src/icons/Plus';
import { X } from 'phosphor-react-native/src/icons/X';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { geocodeSearch } from '@/api/endpoints';
import { Touch, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { PLACES, straightKm } from '@/lib/nearPlaces';
import { radius, touch } from '@/theme';

import { makeFormStyles } from './profileFields';

/** A place a driver picks travellers up from (extras.areas; the server keeps 12, lib/driverMatch.ts). */
export type Area = { name: string; lat: number; lng: number };
export const MAX_AREAS = 12;

/** Known places this close to the driver's base are offered before anything is typed. */
const NEARBY_KM = 45;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Saved areas as the picker holds them: named places with a position, at most twelve. */
export function areasFrom(v: unknown): Area[] {
  return (Array.isArray(v) ? v : [])
    .map((a: any) => ({ name: String(a?.name ?? '').trim(), lat: Number(a?.lat), lng: Number(a?.lng) }))
    .filter((a) => a.name && Number.isFinite(a.lat) && Number.isFinite(a.lng))
    .slice(0, MAX_AREAS);
}

/**
 * "Where do you pick travellers up?" — the website's AreasPicker (components/provider/AreasPicker.tsx)
 * for the app: the chosen areas as chips to remove, known places near the driver's base to tap, and
 * a search for any other town, station or village (the backend's geocoder). A ride search from one
 * of these finds the driver first (backend lib/driverMatch.ts). Their base counts already, so none
 * is required. Used by host setup and a driver listing's editor.
 */
export function AreasPicker({
  areas,
  onChange,
  base,
  testID = 'areas',
}: {
  areas: Area[];
  onChange: (next: Area[]) => void;
  /** The driver's own pin, for the nearby suggestions. */
  base?: { lat: number; lng: number } | null;
  testID?: string;
}) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const formStyles = useAgStyles(makeFormStyles);
  const { c } = useAg();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Area[]>([]);
  const [looking, setLooking] = useState(false);
  const full = areas.length >= MAX_AREAS;
  const has = (name: string) => areas.some((a) => same(a.name, name));

  // Typed names: the known places straight away, then the geocoder for villages and roads.
  useEffect(() => {
    const s = q.trim();
    if (s.length < 3) {
      setFound([]);
      setLooking(false);
      return undefined;
    }
    setLooking(true);
    const controller = new AbortController();
    const id = setTimeout(() => {
      geocodeSearch(s, controller.signal)
        .then((results) =>
          setFound(
            results
              .slice(0, 6)
              .map((r) => ({ name: String(r.display_name).split(',').slice(0, 2).join(',').trim(), lat: Number(r.lat), lng: Number(r.lon) }))
              .filter((a) => a.name && Number.isFinite(a.lat) && Number.isFinite(a.lng))
          )
        )
        .catch(() => !controller.signal.aborted && setFound([]))
        .finally(() => !controller.signal.aborted && setLooking(false));
    }, 400);
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [q]);

  const typed = q.trim().toLowerCase();
  const known: Area[] = typed
    ? PLACES.filter((p) => p.name.toLowerCase().includes(typed) || p.keys.some((k) => k.includes(typed))).map((p) => ({ name: p.name, lat: p.lat, lng: p.lng }))
    : base
      ? PLACES.map((p) => ({ name: p.name, lat: p.lat, lng: p.lng, km: straightKm(base, p) }))
          .filter((p) => p.km <= NEARBY_KM)
          .sort((a, b) => a.km - b.km)
          .slice(0, 10)
          .map(({ name, lat, lng }) => ({ name, lat, lng }))
      : [];
  const offers = [...known, ...found.filter((f) => !known.some((k) => same(k.name, f.name)))].filter((a) => !has(a.name)).slice(0, 10);

  const add = (a: Area) => {
    if (full || has(a.name)) return;
    onChange([...areas, { name: a.name.slice(0, 80), lat: Number(a.lat.toFixed(5)), lng: Number(a.lng.toFixed(5)) }]);
    setQ('');
  };

  return (
    <View style={{ gap: 10 }} testID={testID}>
      {areas.length > 0 ? (
        <View style={styles.chips} testID={`${testID}-chosen`}>
          {areas.map((a) => (
            <Touch
              key={`${a.name}${a.lat}`}
              accessibilityRole="button"
              accessibilityLabel={t('areasRemove', { name: a.name })}
              onPress={() => onChange(areas.filter((x) => x !== a))}
              style={[styles.chip, styles.chipOn]}
              testID={`${testID}-chosen-${a.name}`}
            >
              <MapPin size={14} color={c.onR} weight="bold" />
              <Txt font="bodyMedium" size={14} color={c.onR} numberOfLines={1} style={{ flexShrink: 1 }}>
                {a.name}
              </Txt>
              <X size={13} color={c.onR} weight="bold" />
            </Touch>
          ))}
        </View>
      ) : null}
      {full ? (
        <Txt size={12} lineHeight={17} color={c.ink7} accessibilityRole="text">
          {t('areasFull', { max: MAX_AREAS })}
        </Txt>
      ) : (
        <>
          <View style={formStyles.search}>
            <MagnifyingGlass size={16} color={c.ink7} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={t('areasSearch')}
              placeholderTextColor={c.inkFaint}
              accessibilityLabel={t('areasSearch')}
              autoCorrect={false}
              style={formStyles.searchInput}
              testID={`${testID}-search`}
            />
            {looking ? <ActivityIndicator size="small" color={c.r} /> : null}
          </View>
          {offers.length > 0 ? (
            <View style={{ gap: 6 }}>
              {!typed ? (
                <Txt size={12} color={c.ink7}>
                  {t('areasNearby')}
                </Txt>
              ) : null}
              <View style={styles.chips}>
                {offers.map((a) => (
                  <Touch
                    key={`${a.name}${a.lat}`}
                    accessibilityRole="button"
                    onPress={() => add(a)}
                    style={styles.chip}
                    testID={`${testID}-add-${a.name}`}
                  >
                    <Plus size={13} color={c.ink7} weight="bold" />
                    <Txt font="bodyBold" size={13} color={c.ink7} numberOfLines={1} style={{ flexShrink: 1 }}>
                      {a.name}
                    </Txt>
                  </Touch>
                ))}
              </View>
            </View>
          ) : null}
          {!looking && typed.length >= 3 && offers.length === 0 ? (
            <Txt size={12} color={c.ink7}>
              {t('areasNone')}
            </Txt>
          ) : null}
        </>
      )}
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: touch,
    maxWidth: '100%',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.outline,
    backgroundColor: c.surface,
  },
  chipOn: { borderColor: c.r, backgroundColor: c.r },
});

/**
 * The places a hill driver most often covers, as pills on the place step: Darjeeling's towns, the
 * Kalimpong side, Sikkim, and the plains' station and airport. Each carries its own position (the
 * saved area does), so this list need not match lib/nearPlaces.
 */
export const COVER_PLACES: Area[] = [
  { name: 'Darjeeling', lat: 27.041, lng: 88.2663 },
  { name: 'Kurseong', lat: 26.88, lng: 88.279 },
  { name: 'Mirik', lat: 26.887, lng: 88.187 },
  { name: 'Kalimpong', lat: 27.0594, lng: 88.4695 },
  { name: 'Tinchuley', lat: 27.047, lng: 88.345 },
  { name: 'Takdah', lat: 27.033, lng: 88.36 },
  { name: 'Lamahatta', lat: 27.078, lng: 88.365 },
  { name: 'Pedong', lat: 27.157, lng: 88.613 },
  { name: 'Lava', lat: 27.087, lng: 88.661 },
  { name: 'Sittong', lat: 26.88, lng: 88.36 },
  { name: 'Gangtok (Sikkim)', lat: 27.3389, lng: 88.6065 },
  { name: 'Pelling (Sikkim)', lat: 27.3, lng: 88.235 },
  { name: 'Namchi (Sikkim)', lat: 27.165, lng: 88.364 },
  { name: 'Siliguri', lat: 26.7271, lng: 88.3953 },
  { name: 'NJP Station', lat: 26.6833, lng: 88.4429 },
  { name: 'Bagdogra Airport', lat: 26.6812, lng: 88.3286 },
];
