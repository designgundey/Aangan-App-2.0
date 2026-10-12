import { Redirect, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import {
  Card,
  Photo,
  PrimaryButton,
  ProgressBar,
  Screen,
  ScreenHeader,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { PickCancelled, pickImage } from '@/media/pick';
import { setOnboardingPhoto } from '@/provider/onboardingPhoto';
import { colors, radius } from '@/theme';

/** P2 · LISTING SETUP & VERIFICATION (KYC) */
export default function ProviderSetup() {
  const router = useRouter();
  const { t } = useI18n();
  const { state, setProvider } = useStore();

  const provider = state.provider;
  // Prefer the signed-in person's name even when this device still has an old onboarding draft
  // created by the previous build's demo placeholders.
  const [name, setName] = useState(state.user.name.trim() || provider?.businessName || '');
  const [location, setLocation] = useState(provider?.location ?? '');
  const [upi, setUpi] = useState(provider?.upi ?? '');
  // Required by POST /api/providers/onboard, and the first thing a guest reads about a place.
  const [description, setDescription] = useState('');
  // Without one the first listing goes live at ₹0, and a guest could book it.
  const [price, setPrice] = useState('');
  const [photo, setPhoto] = useState('');
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const choosePhoto = async () => {
    setPhotoError(null);
    setPickingPhoto(true);
    try {
      const file = await pickImage();
      setPhoto(file.dataUrl);
      setOnboardingPhoto(file);
    } catch (err) {
      if (!(err instanceof PickCancelled)) setPhotoError((err as Error).message);
    } finally {
      setPickingPhoto(false);
    }
  };

  const next = () => {
    if (!provider) return;
    setProvider({
      ...provider,
      businessName: name.trim(),
      location: location.trim(),
      upi: upi.trim(),
    });
    router.push(
      `/provider/plan?description=${encodeURIComponent(description.trim())}&price=${Number(price)}`
    );
  };

  // Reached without choosing a business type first (a restored or deep-linked screen): there is
  // no draft to save into, so send them back to pick one rather than leave Save doing nothing.
  if (!state.hydrated) return null;
  if (!provider) return <Redirect href="/provider/join" />;

  const valid =
    name.trim().length > 1 &&
    location.trim().length > 1 &&
    description.trim().length > 9 &&
    Number(price) > 0 &&
    upi.includes('@');

  return (
    <Screen>
      <ScreenHeader />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.titleRow}>
            <Txt font="displayBlack" size={23} style={{ flex: 1, letterSpacing: -0.5 }}>
              {t('setupTitle')}
            </Txt>
            <Slab>
              {t('step')} 2/3
            </Slab>
          </View>
          <View style={{ marginTop: 10 }}>
            <ProgressBar value={0.66} />
          </View>

          <Field label={t('fieldBusinessName')} value={name} onChange={setName} />
          <Field label={t('fieldLocation')} value={location} onChange={setLocation} trailing="📍" />
          <Field
            label={t('fieldDescription')}
            value={description}
            onChange={setDescription}
            multiline
          />

          <Field
            label={t('fieldStartingPrice')}
            value={price}
            onChange={(v) => setPrice(v.replace(/[^0-9]/g, ''))}
            keyboard="numeric"
          />

          <Slab style={{ marginTop: 13 }}>{t('fieldPhotos')}</Slab>
          <Touch accessibilityRole="button" accessibilityLabel={t('addPhoto')} onPress={choosePhoto} disabled={pickingPhoto}>
            <View>
              <Photo uri={photo} height={150} radius={radius.card} />
              <View style={styles.photoOverlay}>
                <Txt font="bodyBold" size={12} color={colors.cream}>
                  {pickingPhoto ? t('uploadingPhoto') : photo ? t('changePhoto') : t('addPhoto')}
                </Txt>
              </View>
            </View>
          </Touch>
          <Txt size={11.5} lineHeight={17} color={colors.textFaint} style={{ marginTop: 7 }}>
            {t('setupPhotoNote')}
          </Txt>
          {photoError ? <Txt size={12} color={colors.danger} style={{ marginTop: 6 }}>{photoError}</Txt> : null}

          <Slab style={{ marginTop: 13 }}>{t('fieldVerification')}</Slab>
          <Card style={styles.nextStepCard}>
            <Txt size={12} lineHeight={18} color={colors.textMuted}>
              {t('setupVerificationLater')}
            </Txt>
          </Card>

          <Field label={t('fieldUpi')} value={upi} onChange={setUpi} keyboard="email-address" />

          <Txt size={11.5} lineHeight={17} color={colors.textFaint} style={{ marginTop: 10 }}>
            {t('verifyNote48')}
          </Txt>
        </ScrollView>

        <View style={styles.footer}>
          <PrimaryButton label={`${t('saveContinue')} →`} onPress={next} disabled={!valid} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Field({
  label,
  value,
  onChange,
  trailing,
  keyboard,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  trailing?: string;
  keyboard?: 'default' | 'email-address' | 'numeric';
  multiline?: boolean;
}) {
  return (
    <Card style={styles.field}>
      <View style={{ flex: 1 }}>
        <Slab size={10}>{label}</Slab>
        <TextInput
          value={value}
          onChangeText={onChange}
          accessibilityLabel={label}
          keyboardType={keyboard ?? 'default'}
          autoCapitalize={keyboard === 'email-address' ? 'none' : 'sentences'}
          multiline={multiline}
          numberOfLines={multiline ? 3 : 1}
          style={[styles.input, multiline && styles.inputMulti]}
        />
      </View>
      {trailing ? <Txt size={16}>{trailing}</Txt> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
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
  inputMulti: { minHeight: 58, textAlignVertical: 'top' },
  nextStepCard: { marginTop: 7, paddingHorizontal: 14, paddingVertical: 11 },
  photoOverlay: {
    position: 'absolute', bottom: 10, right: 10, backgroundColor: 'rgba(23,33,27,0.78)',
    borderRadius: radius.chip, paddingHorizontal: 12, paddingVertical: 7,
  },
  footer: { paddingHorizontal: 24, paddingBottom: 28, paddingTop: 8 },
});
