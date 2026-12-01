import React, { useState } from 'react';
import { View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { PrimaryButton, SecondaryButton, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { captureLivePosition } from '@/location/live';
import { verifyListingPlace, type ListingLocation, type LocationStamp, type PhoneFix } from '@/provider/listingLocation';
import { colors } from '@/theme';

import { FormField } from './FormField';

/**
 * Confirm where ONE listing is (decision 2026-11-26: each listing verifies on its own), by its
 * Google Maps link, the phone's location, or both, as the website's LocationVerify. Phones are often
 * a few hundred metres off in the hills, so with both the link sets the spot and the phone only
 * confirms the host is there; a phone that disagrees never fails the check (backend
 * lib/locationCheck.ts). The reading is sent with Android's mock-location flag; the server refuses
 * a mocked one in words for the host.
 */
export function LocationVerify({
  listingId,
  stamp,
  onVerified,
}: {
  listingId: string;
  /** The listing's extras.location_verified, when it has one. */
  stamp: LocationStamp | null | undefined;
  onVerified: (loc: ListingLocation) => void;
}) {
  const { t } = useI18n();
  const [url, setUrl] = useState('');
  const [fix, setFix] = useState<PhoneFix | null>(null);
  const [busy, setBusy] = useState<'gps' | 'verify' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const useMine = async () => {
    if (busy) return;
    setError(null);
    setBusy('gps');
    try {
      const reading = await captureLivePosition();
      setFix({ latitude: reading.latitude, longitude: reading.longitude, accuracy: reading.accuracy, mocked: reading.mocked });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const verify = async () => {
    if (busy || (!url.trim() && !fix)) return;
    setError(null);
    setNote(null);
    setBusy('verify');
    try {
      const loc = await verifyListingPlace(listingId, { mapsUrl: url, fix });
      // The phone was far from the link's pin: say the link was used, so the host can check it.
      if (loc.gps_gap_m !== undefined && loc.source === 'google_maps_link') {
        setNote(t('lvFar', { km: (loc.gps_gap_m / 1000).toFixed(1) }));
      }
      setUrl('');
      setFix(null);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onVerified(loc);
    } catch (e) {
      setError((e as Error).message);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setBusy(null);
    }
  };

  const how =
    stamp?.source === 'live_capture' ? t('lvByPhone') : stamp?.source === 'maps_link_on_site' ? t('lvByBoth') : t('lvByLink');
  const when = stamp?.verified_at
    ? new Date(stamp.verified_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

  return (
    <View testID="listing-location">
      {stamp?.verified_at ? (
        <Txt size={13} lineHeight={19} color={colors.green} testID="listing-location-verified">
          ✓ {t('lvVerified', { how, when })}
        </Txt>
      ) : (
        <Txt size={13} lineHeight={19} color={colors.inkSoft}>
          {t('lvIntro')}
        </Txt>
      )}
      <FormField
        label={t('lvLink')}
        value={url}
        placeholder={t('verifyLocationPlaceholder')}
        onChange={(v) => {
          setUrl(v);
          setError(null);
        }}
        keyboard="url"
        invalid={error !== null && !!url.trim()}
      />
      <View style={{ marginTop: 10 }}>
        <SecondaryButton
          label={busy === 'gps' ? t('lvLocating') : fix ? t('lvAgain') : t('lvMine')}
          onPress={() => void useMine()}
          disabled={busy !== null}
        />
      </View>
      {fix ? (
        <Txt size={12} lineHeight={17} color={colors.green} style={{ marginTop: 6, marginLeft: 4 }} testID="listing-location-fix">
          {t('lvGot', { m: Math.round(fix.accuracy) })}
        </Txt>
      ) : null}
      <View style={{ marginTop: 10 }}>
        <PrimaryButton
          label={busy === 'verify' ? t('lvChecking') : t('lvVerify')}
          onPress={() => void verify()}
          disabled={busy !== null || (!url.trim() && !fix)}
        />
      </View>
      {note ? (
        <Txt size={12.5} lineHeight={18} color={colors.inkSoft} style={{ marginTop: 8 }} testID="listing-location-note">
          {note}
        </Txt>
      ) : null}
      {error ? (
        <Txt size={12.5} lineHeight={18} color={colors.danger} style={{ marginTop: 8 }}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
}
