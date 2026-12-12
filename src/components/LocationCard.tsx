import { MapPin } from 'phosphor-react-native/src/icons/MapPin';
import { SealCheck } from 'phosphor-react-native/src/icons/SealCheck';
import React, { useMemo, useState } from 'react';
import { Image, Linking, StyleSheet, View, type ViewStyle } from 'react-native';

import { useI18n } from '@/i18n';
import { openDirections } from '@/lib/contact';
import { API_BASE } from '@/api/client';
import {
  OSM_ATTRIBUTION,
  OSM_ATTRIBUTION_URL,
  OSM_TILE_HOST,
  TILE_SIZE,
  tileView,
} from '@/lib/osmTiles';
import { radius, touch } from '@/theme';

import { Touch } from './ui';
import { Txt } from './Txt';
import { useAgStyles, useAg, type Ag } from '@/ag';

/**
 * Google Maps static-map key. It ships inside the app, so treat it as public.
 *
 * Restrict it to the Static Maps API only. An "Android apps" restriction (package name and SHA-1)
 * does NOT work here: the map is an ordinary HTTPS image request, which carries no package
 * identity, so such a key would be refused outright. Because the key cannot be locked to this app,
 * the protection that actually matters is a low daily quota on the Static Maps API in Google
 * Cloud, so a copied key can cost only a small, fixed amount.
 *
 * Without a key the card still works: it shows the pin as coordinates with the same "open in
 * Maps" action.
 */
const MAPS_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY?.trim();

export function staticMapUrl(latitude: number, longitude: number, key = MAPS_KEY): string | null {
  if (!key) return null;
  const pin = `${latitude},${longitude}`;
  return (
    'https://maps.googleapis.com/maps/api/staticmap' +
    `?center=${pin}&zoom=15&size=640x320&scale=2&maptype=roadmap` +
    `&markers=color:0x007C85%7C${pin}&key=${encodeURIComponent(key)}`
  );
}

const MAP_HEIGHT = 150;

/**
 * Where map tiles come from. The aangan backend fetches and caches them with the User-Agent
 * OpenStreetMap requires; the phone cannot send that itself, and OSM answers anonymous app traffic
 * with an "Access blocked" picture. Only the no-server demo falls back to OSM directly.
 */
const TILE_HOST = API_BASE ? `${API_BASE}/api/maps/tiles` : OSM_TILE_HOST;

/** Street-level zoom: a few blocks across, enough to tell which side of a hill a place is on. */
const OSM_ZOOM = 15;

/**
 * Where a listing is: a map preview of its pin, a badge when the host confirmed that pin with a
 * Google Maps link, and a button that opens the pin in the phone's maps app. Renders nothing for
 * a listing without coordinates, rather than a map of the Gulf of Guinea.
 */
export function LocationCard({
  latitude,
  longitude,
  label,
  verified = false,
  style,
}: {
  latitude?: number | null;
  longitude?: number | null;
  /** Shown under the map, and used as the pin's name in the maps app. */
  label: string;
  verified?: boolean;
  style?: ViewStyle;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const [mapFailed, setMapFailed] = useState(false);
  // Tiles that failed to load. The preview gives up only when none of them arrived.
  const [failedTiles, setFailedTiles] = useState(0);
  const [width, setWidth] = useState(0);

  const hasPin = typeof latitude === 'number' && typeof longitude === 'number';
  const view = useMemo(
    () =>
      hasPin && width > 0 ? tileView(latitude as number, longitude as number, OSM_ZOOM, width, MAP_HEIGHT, TILE_HOST) : null,
    [hasPin, latitude, longitude, width]
  );

  if (!hasPin) return null;

  // Google's static map when a key is configured, otherwise OpenStreetMap tiles, which need none.
  const googleUri = mapFailed ? null : staticMapUrl(latitude as number, longitude as number);
  const osmDown = view !== null && failedTiles >= view.tiles.length;
  const labels = { unavailable: t('contactUnavailable'), failed: t('contactFailed') };

  return (
    <View style={[styles.card, style]}>
      <View style={styles.map} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        {googleUri ? (
          <Image
            source={{ uri: googleUri }}
            accessibilityLabel={label}
            resizeMode="cover"
            style={StyleSheet.absoluteFill}
            onError={() => setMapFailed(true)}
          />
        ) : view && !osmDown ? (
          <View style={StyleSheet.absoluteFill} accessibilityLabel={label}>
            {view.tiles.map((tile) => (
              <Image
                key={tile.key}
                source={{ uri: tile.url }}
                style={{ position: 'absolute', left: tile.left, top: tile.top, width: TILE_SIZE, height: TILE_SIZE }}
                onError={() => setFailedTiles((n) => n + 1)}
              />
            ))}
            {/* The pin's tip is the viewport centre, so the icon is lifted by its own height. */}
            <View pointerEvents="none" style={[styles.marker, { left: view.pin.x - 16, top: view.pin.y - 32 }]}>
              <MapPin size={32} weight="fill" color={c.r} />
            </View>
            <Touch
              accessibilityRole="link"
              accessibilityLabel={OSM_ATTRIBUTION}
              onPress={() => void Linking.openURL(OSM_ATTRIBUTION_URL).catch(() => {})}
              style={styles.credit}
            >
              <Txt size={9.5} color={c.inkStrong}>
                {OSM_ATTRIBUTION}
              </Txt>
            </Touch>
          </View>
        ) : (
          <View style={styles.fallback}>
            <MapPin size={30} weight="fill" color={c.r} />
            <Txt font="bodySemi" size={12} color={c.inkMuted} style={{ marginTop: 6 }}>
              {(latitude as number).toFixed(4)}, {(longitude as number).toFixed(4)}
            </Txt>
          </View>
        )}
        {verified ? (
          <View style={styles.badge}>
            <SealCheck size={13} weight="fill" color={c.rPress} />
            <Txt font="bodyBold" size={11} color={c.rPress}>
              {t('locationVerified')}
            </Txt>
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Txt size={12.5} lineHeight={18} color={c.ink7} style={{ flex: 1 }} numberOfLines={2}>
          {label}
        </Txt>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={t('openInMaps')}
          onPress={() => void openDirections({ latitude, longitude, label }, labels)}
          style={styles.open}
        >
          <Txt font="bodyBold" size={12} color={c.onR}>
            {t('openInMaps')}
          </Txt>
        </Touch>
      </View>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  map: { height: MAP_HEIGHT, backgroundColor: c.soft, overflow: 'hidden' },
  marker: { position: 'absolute', width: 32, height: 32 },
  credit: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    backgroundColor: c.surface,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    left: 10,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: c.rTint,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  open: {
    backgroundColor: c.r,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
    minHeight: touch,
    justifyContent: 'center',
  },
});
