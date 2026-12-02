import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';

import { PrimaryButton, Screen, ScreenHeader, Txt, useToast } from '@/components';
import { useAg } from '@/ag';
import { useI18n } from '@/i18n';
import { FormField } from '@/provider/form/FormField';
import { MapsLinkVerify } from '@/provider/form/MapsLinkVerify';
import { PlaceField, usePlacePicker } from '@/provider/form/PlaceField';
import { roleCopy } from '@/provider/form/roleCopy';
import { useStore } from '@/state/store';
import { formMax } from '@/theme';

/**
 * EDIT BUSINESS.
 *
 * The fields PATCH /api/providers/me will write: business name, location and its pin, the public
 * contact number and the payout UPI id. Built from the same fields and location picker as host
 * setup and the listing editor. The business type and plan are not editable here — the server
 * refuses to re-type a provider, and the plan is changed by paying.
 */
export default function EditBusiness() {
  const router = useRouter();
  const { t } = useI18n();
  const { c } = useAg();
  const toast = useToast();
  const { state, updateProviderProfile, verifyLocation } = useStore();
  const provider = state.provider;
  const copy = roleCopy(provider?.role);

  const [businessName, setBusinessName] = useState(provider?.businessName ?? '');
  const [phone, setPhone] = useState(provider?.contactPhone ?? '');
  const [upi, setUpi] = useState(provider?.upi ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const place = usePlacePicker(
    provider?.location ?? '',
    typeof provider?.latitude === 'number' && typeof provider?.longitude === 'number'
      ? {
          latitude: provider.latitude,
          longitude: provider.longitude,
          source: 'saved',
          label: provider.location,
          verified: provider.locationVerified === true,
        }
      : null
  );

  const valid = businessName.trim().length >= 2 && place.location.trim().length >= 2;

  const verify = async (mapsUrl: string) => {
    const pin = await verifyLocation(mapsUrl);
    place.setPin({ ...pin, source: 'saved', label: place.location, verified: true });
    toast.success(t('verifyLocationDone'));
  };

  const save = async () => {
    setError(null);
    if (!valid || saving) return;
    setSaving(true);
    const moved = place.pin && place.pin.source !== 'saved' ? place.pin : null;
    try {
      await updateProviderProfile({
        businessName: businessName.trim(),
        location: place.location.trim(),
        // Left blank means unchanged; the field is prefilled from the profile when we have it.
        contactPhone: phone.trim() || undefined,
        upi: upi.trim(),
        ...(moved ? { latitude: moved.latitude, longitude: moved.longitude } : {}),
      });
      router.back();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title={t('editBusiness')} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <FormField
            label={t('fieldBusinessName')}
            value={businessName}
            placeholder={t(copy.name)}
            onChange={setBusinessName}
          />
          <PlaceField picker={place} label={t('fieldLocation')} placeholder={t(copy.location)} />
          <FormField label={t('fieldPhone')} value={phone} placeholder="+91…" onChange={setPhone} />
          <FormField label={t('fieldUpi')} value={upi} placeholder="name@bank" onChange={setUpi} keyboard="email-address" />

          {!place.pin?.verified ? <MapsLinkVerify onVerify={verify} /> : null}

          {error ? (
            <Txt size={12.5} lineHeight={18} color={c.fail} style={{ marginTop: 12 }}>
              {error}
            </Txt>
          ) : null}

          <View style={{ marginTop: 20 }}>
            <PrimaryButton
              label={saving ? t('savingListing') : t('saveChanges')}
              onPress={() => void save()}
              disabled={!valid || saving}
              haptic="success"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 40,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
});
