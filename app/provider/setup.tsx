import { Redirect, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';

import { Card, PrimaryButton, ProgressBar, Screen, ScreenHeader, Slab, Txt, useToast } from '@/components';
import { useI18n } from '@/i18n';
import { useKeyboardOpen } from '@/components/useKeyboardOpen';
import type { StringKey } from '@/i18n/strings';
import { useStore } from '@/state/store';
import { PickCancelled, pickImage } from '@/media/pick';
import { setupMissing } from '@/lib/setupForm';
import { normaliseVehicleNumber, VEHICLE_TYPE_MAX_LENGTH } from '@/lib/vehicle';
import { setOnboardingPhoto } from '@/provider/onboardingPhoto';
import { FormField as Field } from '@/provider/form/FormField';
import { PhotoField } from '@/provider/form/PhotoField';
import { PlaceField, usePlacePicker } from '@/provider/form/PlaceField';
import { roleCopy } from '@/provider/form/roleCopy';
import { DescriptionChips, HelpWhatsApp, HereNowButton, PriceChips } from '@/provider/form/QuickFill';
import { colors } from '@/theme';

/** P2 · LISTING SETUP & VERIFICATION (KYC) */
export default function ProviderSetup() {
  const keyboardOpen = useKeyboardOpen();
  const router = useRouter();
  const { t } = useI18n();
  const { state, setProvider } = useStore();

  const provider = state.provider;
  const role = provider?.role ?? 'homestay';
  const isDriver = role === 'driver';
  const copy = roleCopy(role);
  // Prefer the signed-in person's name even when this device still has an old onboarding draft
  // created by the previous build's demo placeholders.
  const [name, setName] = useState(state.user.name.trim() || provider?.businessName || '');
  const [upi, setUpi] = useState(provider?.upi ?? '');
  // Required by POST /api/providers/onboard, and the first thing a guest reads about a place.
  const [description, setDescription] = useState('');
  // Without one the first listing goes live at ₹0, and a guest could book it.
  const [price, setPrice] = useState('');
  // A driver's vehicle, and the number on its plate — the verification photo is checked against it.
  const [vehicle, setVehicle] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [photo, setPhoto] = useState('');
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const toast = useToast();

  // The place the host means: a label plus a pin on the map, shared with the listing editor.
  const place = usePlacePicker(provider?.location ?? '');
  const location = place.location;
  const pin = place.pin;

  const missing: StringKey[] = setupMissing({ name, location, pin, description, price, upi, isDriver, vehicleNumber });
  const err = (k: StringKey) => showErrors && missing.includes(k);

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
    if (missing.length > 0) {
      setShowErrors(true);
      toast.error(`${t('setupMissingPrefix')} ${missing.map((k) => t(k)).join(', ')}`);
      return;
    }
    setProvider({
      ...provider,
      businessName: name.trim(),
      location: location.trim(),
      upi: upi.trim(),
    });
    const vehicleParams = isDriver
      ? `&vehicle=${encodeURIComponent(vehicle.trim())}&plate=${encodeURIComponent(normaliseVehicleNumber(vehicleNumber) ?? '')}`
      : '';
    const pinParams = pin ? `&lat=${pin.latitude}&lng=${pin.longitude}` : '';
    router.push(
      `/provider/plan?description=${encodeURIComponent(description.trim())}&price=${Number(price)}${pinParams}${vehicleParams}`
    );
  };

  // Reached without choosing a business type first (a restored or deep-linked screen): there is
  // no draft to save into, so send them back to pick one rather than leave Save doing nothing.
  if (!state.hydrated) return null;
  if (!provider) return <Redirect href="/provider/join" />;


  return (
    <Screen>
      <ScreenHeader />
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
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

          <Field
            label={t('fieldBusinessName')}
            value={name}
            placeholder={t(copy.name)}
            onChange={setName}
            invalid={err('setupMissingName')}
          />
          {/* Easiest for a host standing at their own door: one tap, no typing, no map. */}
          <HereNowButton busy={place.locating} onPress={() => void place.useMine()} />
          <PlaceField
            picker={place}
            label={t('fieldLocation')}
            placeholder={t(copy.location)}
            invalid={err('setupMissingLocation') || err('setupMissingPin')}
          />
          <Field
            label={t(copy.descriptionLabel)}
            value={description}
            placeholder={t(copy.description)}
            onChange={setDescription}
            multiline
            invalid={err('setupMissingDescription')}
          />
          <DescriptionChips type={role} text={description} place={location} onChange={setDescription} />

          <Field
            label={t(copy.priceLabel)}
            value={price}
            onChange={(v) => setPrice(v.replace(/[^0-9]/g, ''))}
            keyboard="numeric"
            invalid={err('setupMissingPrice')}
          />
          <PriceChips type={role} value={price} onPick={setPrice} />

          {/* Straight after the price, in the order the validation reports it. It used to sit under
              the photo and the verification note, below the fold behind the Save bar, so a host who
              had filled everything visible was refused for a field they could not see. */}
          <Field
            label={t('fieldUpi')}
            value={upi}
            placeholder="e.g. yourname@bank"
            onChange={setUpi}
            keyboard="email-address"
            invalid={err('setupMissingUpi')}
          />
          <Txt size={11.5} color={colors.textFaint} style={{ marginTop: 6, marginLeft: 4 }}>
            {t('quickUpiLater')}
          </Txt>

          {isDriver ? (
            <>
              <Field
                label={t('fieldVehicle')}
                value={vehicle}
                placeholder={t('setupVehiclePh')}
                onChange={(v) => setVehicle(v.slice(0, VEHICLE_TYPE_MAX_LENGTH))}
              />
              <Field
                label={t('fieldVehicleNumber')}
                value={vehicleNumber}
                placeholder={t('setupVehicleNumberPh')}
                onChange={(v) => setVehicleNumber(v.toUpperCase())}
                autoCapitalize="characters"
                invalid={err('setupMissingVehicleNumber')}
              />
            </>
          ) : null}

          <PhotoField
            label={t(copy.photoLabel)}
            uri={photo}
            busy={pickingPhoto}
            error={photoError}
            note={t('setupPhotoNote')}
            onPress={() => void choosePhoto()}
          />

          <Slab style={{ marginTop: 13 }}>{t('fieldVerification')}</Slab>
          <Card style={styles.nextStepCard}>
            <Txt size={12} lineHeight={18} color={colors.textMuted}>
              {t('setupVerificationLater')}
            </Txt>
          </Card>

          <Txt size={11.5} lineHeight={17} color={colors.textFaint} style={{ marginTop: 10 }}>
            {t('verifyNote48')}
          </Txt>
          <HelpWhatsApp type={role} name={state.user.name} phone={state.user.phone} />
        </ScrollView>

        <View style={[styles.footer, keyboardOpen && styles.footerTyping]}>
          <PrimaryButton label={`${t('saveContinue')} →`} onPress={next} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  nextStepCard: { marginTop: 7, paddingHorizontal: 14, paddingVertical: 11 },
  footer: { paddingHorizontal: 24, paddingBottom: 70, paddingTop: 8 },
  // The lift is for the bottom of the screen; with the keyboard up it only hides the field.
  footerTyping: { paddingBottom: 12 },
});
