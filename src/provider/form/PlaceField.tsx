import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { geocodeSearch } from '@/api/endpoints';
import { Touch, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { captureLivePosition } from '@/location/live';
import { toPlaces, type Place } from '@/lib/places';
import { nearestAreaLabel } from '@/lib/hostQuickFill';
import { inListingRegion } from '@/lib/setupForm';
import { radius, touch } from '@/theme';

import { FormField } from './FormField';
import { PinMap } from './PinMap';

/**
 * Where a place is, as a point on the map. The typed text is only its label: without a pin a
 * listing has no map, no distance and no directions. A pin comes from a suggestion (`search`),
 * the phone's own position (`gps`), a drag or tap on the pin map (`map`), or what the listing
 * already had (`saved`).
 */
export type Pin = {
  latitude: number;
  longitude: number;
  source: 'search' | 'gps' | 'map' | 'saved';
  label?: string;
  /** Confirmed with a Google Maps link. Lost as soon as the pin moves. */
  verified?: boolean;
  /** A `gps` pin: how sure the phone was, in metres, and Android's mock-location flag. */
  accuracy?: number;
  mocked?: boolean;
};

/** The state behind a PlaceField: the label, the pin, and the suggestion search. */
export function usePlacePicker(initialLocation = '', initialPin: Pin | null = null) {
  const { t } = useI18n();
  const [location, setLocationText] = useState(initialLocation);
  const [pin, setPin] = useState<Pin | null>(initialPin);
  const [places, setPlaces] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Suggestions as they type, once past three characters (the server refuses fewer and rate
  // limits the rest). Skipped while the text is still the label of the pin it belongs to.
  useEffect(() => {
    const needle = location.trim();
    const settled = pin !== null && pin.source !== 'gps' && pin.label === location;
    if (settled || needle.length < 3 || !isApiEnabled()) {
      setPlaces([]);
      setSearching(false);
      setSearched(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(() => {
      geocodeSearch(needle, controller.signal)
        .then((results) => {
          setPlaces(toPlaces(results));
          setSearched(true);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setPlaces([]);
            setSearched(true);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 600);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // `pin` only matters through its label, which changes together with `location`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  const onText = (v: string) => {
    setLocationText(v);
    setError(null);
    // Editing the label of a searched-for pin means it is no longer that place. A GPS or saved pin
    // stays: the host is only renaming where they are.
    if (pin?.source === 'search' && pin.label !== v) setPin(null);
  };

  const pick = (place: Place) => {
    if (!inListingRegion(place)) {
      setError(t('wzLocOutside'));
      return;
    }
    setLocationText(place.label);
    setPin({ latitude: place.latitude, longitude: place.longitude, source: 'search', label: place.label });
    setPlaces([]);
    setSearched(false);
    setError(null);
  };

  const useMine = async () => {
    if (locating) return;
    setLocating(true);
    setError(null);
    try {
      const fix = await captureLivePosition();
      if (!inListingRegion(fix)) {
        // Outside India: a pin there would be refused later (hosts list anywhere in India).
        setError(t('wzLocOutside'));
        return;
      }
      // Nothing typed yet: name the spot after the nearest known place ("Near Ghum Railway
      // Station"), so "I am here now" needs no typing at all. A typed name is kept.
      const label = location.trim() ? location : (nearestAreaLabel(fix.latitude, fix.longitude) ?? '');
      if (label !== location) setLocationText(label);
      setPin({ latitude: fix.latitude, longitude: fix.longitude, source: 'gps', label, accuracy: fix.accuracy, mocked: fix.mocked });
      setPlaces([]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLocating(false);
    }
  };

  /**
   * The pin dragged or the map tapped (PinMap): the pin moves there and keeps its label, as the
   * website's movePin. Outside India it still moves, with the website's "outside" line, and the
   * form refuses it until it is back. A moved pin is no longer a verified one, nor a GPS reading.
   */
  const moveTo = useCallback((latitude: number, longitude: number) => {
    setError(inListingRegion({ latitude, longitude }) ? null : t('wzLocOutside'));
    setPin((prev) => ({ latitude, longitude, source: 'map', label: prev?.label }));
    setPlaces([]);
  }, [t]);

  /** Adopts a saved listing once it has loaded. */
  const reset = useCallback((nextLocation: string, nextPin: Pin | null) => {
    setLocationText(nextLocation);
    setPin(nextPin);
    setPlaces([]);
    setSearched(false);
    setError(null);
  }, []);

  return { location, pin, setPin, places, searching, searched, locating, error, onText, pick, useMine, moveTo, reset };
}

export type PlacePicker = ReturnType<typeof usePlacePicker>;

/**
 * The location field with its suggestions, a 📍 button for "where I am now", a status line, and
 * a map of the pin once there is one. Used by host setup and the listing editor alike.
 */
export function PlaceField({
  picker,
  label,
  placeholder,
  invalid,
}: {
  picker: PlacePicker;
  label: string;
  placeholder?: string;
  invalid?: boolean;
}) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { location, pin, places, searching, searched, locating, error } = picker;

  return (
    <>
      <FormField
        label={label}
        value={location}
        placeholder={placeholder}
        onChange={picker.onText}
        trailing="📍"
        trailingLabel={t('placeUseMine')}
        trailingBusy={locating}
        onTrailingPress={() => void picker.useMine()}
        invalid={invalid}
      />
      {places.map((place) => (
        <Touch
          key={`${place.latitude},${place.longitude}`}
          accessibilityRole="button"
          accessibilityLabel={place.label}
          onPress={() => picker.pick(place)}
          style={styles.placeRow}
        >
          <Txt size={13} color={c.inkStrong} numberOfLines={1}>
            📍 {place.label}
          </Txt>
        </Touch>
      ))}
      <Txt
        size={11.5}
        lineHeight={16}
        color={error ? c.fail : pin ? c.r : c.inkFaint}
        style={{ marginTop: 6, marginLeft: 4 }}
      >
        {error
          ? error
          : locating
            ? t('placeLocating')
            : searching
              ? t('placeSearching')
              : pin
                ? t('placePinned', { lat: pin.latitude.toFixed(4), lng: pin.longitude.toFixed(4) })
                : searched && places.length === 0
                  ? t('placeNone')
                  : t('placeHint')}
      </Txt>
      {pin ? (
        <View style={{ marginTop: 8, gap: 6 }}>
          <PinMap
            latitude={pin.latitude}
            longitude={pin.longitude}
            accuracy={pin.source === 'gps' ? pin.accuracy : undefined}
            label={location || label}
            verified={pin.verified === true}
            onMove={picker.moveTo}
            testID="place-pin-map"
          />
          <Txt size={11.5} lineHeight={16} color={c.inkMuted} style={{ marginLeft: 4 }}>
            {t('hxLocDrag')}
          </Txt>
        </View>
      ) : null}
    </>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  placeRow: {
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: radius.chip,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    minHeight: touch,
    justifyContent: 'center',
  },
});
