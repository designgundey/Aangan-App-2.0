import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Card, LocationCard, PrimaryButton, Screen, ScreenHeader, SecondaryButton, Slab, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, formMax } from '@/theme';

/**
 * EDIT BUSINESS.
 *
 * The fields PATCH /api/providers/me will write: business name, location, the public contact
 * number and the payout UPI id. The business type and plan are not editable here — the server
 * refuses to re-type a provider, and the plan is changed by paying.
 */
export default function EditBusiness() {
  const router = useRouter();
  const { t } = useI18n();
  const { state, updateProviderProfile, verifyLocation } = useStore();
  const provider = state.provider;

  const [businessName, setBusinessName] = useState(provider?.businessName ?? '');
  const [location, setLocation] = useState(provider?.location ?? '');
  const [phone, setPhone] = useState(provider?.contactPhone ?? '');
  const [upi, setUpi] = useState(provider?.upi ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mapsUrl, setMapsUrl] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [mapsError, setMapsError] = useState<string | null>(null);

  const verify = async () => {
    setMapsError(null);
    if (!mapsUrl.trim() || verifying) return;
    setVerifying(true);
    try {
      await verifyLocation(mapsUrl.trim());
      setMapsUrl('');
    } catch (err) {
      setMapsError((err as Error).message);
    } finally {
      setVerifying(false);
    }
  };

  const valid = businessName.trim().length >= 2 && location.trim().length >= 2;

  const save = async () => {
    setError(null);
    if (!valid || saving) return;
    setSaving(true);
    try {
      await updateProviderProfile({
        businessName: businessName.trim(),
        location: location.trim(),
        // Left blank means unchanged; the field is prefilled from the profile when we have it.
        contactPhone: phone.trim() || undefined,
        upi: upi.trim(),
      });
      router.back();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const fields: {
    key: string;
    label: string;
    value: string;
    set: (v: string) => void;
    props?: React.ComponentProps<typeof TextInput>;
  }[] = [
    { key: 'name', label: t('fieldBusinessName'), value: businessName, set: setBusinessName },
    { key: 'location', label: t('fieldLocation'), value: location, set: setLocation },
    {
      key: 'phone',
      label: t('fieldPhone'),
      value: phone,
      set: setPhone,
      props: { keyboardType: 'phone-pad', placeholder: '+91…', placeholderTextColor: colors.textFaint },
    },
    {
      key: 'upi',
      label: t('fieldUpi'),
      value: upi,
      set: setUpi,
      props: { autoCapitalize: 'none', autoCorrect: false, placeholder: 'name@bank', placeholderTextColor: colors.textFaint },
    },
  ];

  return (
    <Screen>
      <ScreenHeader title={t('editBusiness')} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {fields.map((f) => (
            <Card key={f.key} style={styles.field}>
              <View style={{ flex: 1 }}>
                <Slab size={10}>{f.label}</Slab>
                <TextInput
                  value={f.value}
                  onChangeText={f.set}
                  accessibilityLabel={f.label}
                  style={styles.input}
                  {...f.props}
                />
              </View>
            </Card>
          ))}

          <Slab style={{ marginTop: 18, marginBottom: 8 }}>{t('verifyLocationTitle')}</Slab>
          <LocationCard
            latitude={provider?.latitude}
            longitude={provider?.longitude}
            label={provider?.location ?? ''}
            verified={provider?.locationVerified}
          />
          {typeof provider?.latitude !== 'number' ? (
            <Txt size={12} color={colors.textFaint}>
              {t('verifyLocationNone')}
            </Txt>
          ) : null}
          <Txt size={12} lineHeight={18} color={colors.textMuted} style={{ marginVertical: 8 }}>
            {t('verifyLocationHint')}
          </Txt>
          <Card style={styles.field}>
            <View style={{ flex: 1 }}>
              <Slab size={10}>{t('verifyLocationField')}</Slab>
              <TextInput
                value={mapsUrl}
                onChangeText={setMapsUrl}
                accessibilityLabel={t('verifyLocationField')}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                placeholder={t('verifyLocationPlaceholder')}
                placeholderTextColor={colors.textFaint}
                style={styles.input}
              />
            </View>
          </Card>
          {mapsError ? (
            <Txt size={12.5} lineHeight={18} color={colors.danger} style={{ marginTop: 8 }}>
              {mapsError}
            </Txt>
          ) : null}
          <View style={{ marginTop: 10 }}>
            <SecondaryButton
              label={verifying ? t('verifyLocationBusy') : t('verifyLocationCta')}
              onPress={verify}
              disabled={!mapsUrl.trim() || verifying}
            />
          </View>

          {error ? (
            <Txt size={12.5} lineHeight={18} color={colors.danger} style={{ marginTop: 12 }}>
              {error}
            </Txt>
          ) : null}

          <View style={{ marginTop: 20 }}>
            <PrimaryButton
              label={saving ? t('savingListing') : t('saveChanges')}
              onPress={save}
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
  field: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 14,
    color: colors.text,
    marginTop: 3,
    padding: 0,
  },
});
