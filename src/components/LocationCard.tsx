import { MapPin, SealCheck } from 'phosphor-react-native';
import React, { useState } from 'react';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';

import { useI18n } from '@/i18n';
import { openDirections } from '@/lib/contact';
import { colors, radius } from '@/theme';

import { Touch } from './ui';
import { Txt } from './Txt';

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
    `&markers=color:0x2C5E3B%7C${pin}&key=${encodeURIComponent(key)}`
  );
}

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
  const { t } = useI18n();
  const [mapFailed, setMapFailed] = useState(false);

  if (typeof latitude !== 'number' || typeof longitude !== 'number') return null;

  const uri = mapFailed ? null : staticMapUrl(latitude, longitude);
  const labels = { unavailable: t('contactUnavailable'), failed: t('contactFailed') };

  return (
    <View style={[styles.card, style]}>
      <View style={styles.map}>
        {uri ? (
          <Image
            source={{ uri }}
            accessibilityLabel={label}
            resizeMode="cover"
            style={StyleSheet.absoluteFill}
            onError={() => setMapFailed(true)}
          />
        ) : (
          <View style={styles.fallback}>
            <MapPin size={30} weight="fill" color={colors.green} />
            <Txt font="bodySemi" size={12} color={colors.textMuted} style={{ marginTop: 6 }}>
              {latitude.toFixed(4)}, {longitude.toFixed(4)}
            </Txt>
          </View>
        )}
        {verified ? (
          <View style={styles.badge}>
            <SealCheck size={13} weight="fill" color={colors.ink} />
            <Txt font="bodyBold" size={11} color={colors.ink}>
              {t('locationVerified')}
            </Txt>
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Txt size={12.5} lineHeight={18} color={colors.textBody} style={{ flex: 1 }} numberOfLines={2}>
          {label}
        </Txt>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={t('openInMaps')}
          onPress={() => void openDirections({ latitude, longitude, label }, labels)}
          style={styles.open}
        >
          <Txt font="bodyBold" size={12} color={colors.cream}>
            {t('openInMaps')}
          </Txt>
        </Touch>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  map: { height: 150, backgroundColor: colors.greenTint },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    left: 10,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.lime,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  open: {
    backgroundColor: colors.green,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
});
