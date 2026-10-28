import { Redirect, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { isApiEnabled } from '@/api/client';
import { geocodeSearch } from '@/api/endpoints';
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
  useToast,
} from '@/components';
import { useI18n } from '@/i18n';
import { useKeyboardOpen } from '@/components/useKeyboardOpen';
import type { StringKey } from '@/i18n/strings';
import { useStore } from '@/state/store';
import { PickCancelled, pickImage } from '@/media/pick';
import { captureLivePosition } from '@/location/live';
import { toPlaces, type Place } from '@/lib/places';
import { inServiceRegion } from '@/lib/region';
import { setupMissing } from '@/lib/setupForm';
import { normaliseVehicleNumber, VEHICLE_TYPE_MAX_LENGTH } from '@/lib/vehicle';
import { setOnboardingPhoto } from '@/provider/onboardingPhoto';
import { colors, radius } from '@/theme';

/**
 * What each kind of business sees as an example. The form used to show a homestay's name and
 * address to a driver, a café and a shop alike.
 */
const ROLE_COPY: Record<string, { name: StringKey; location: StringKey; description: StringKey }> = {
  homestay: { name: 'setupNameHomestay', location: 'setupLocationHomestay', description: 'setupDescHomestay' },
  driver: { name: 'setupNameDriver', location: 'setupLocationDriver', description: 'setupDescDriver' },
  cafe: { name: 'setupNameCafe', location: 'setupLocationCafe', description: 'setupDescCafe' },
  shop: { name: 'setupNameShop', location: 'setupLocationShop', description: 'setupDescShop' },
};

/** P2 · LISTING SETUP & VERIFICATION (KYC) */
export default function ProviderSetup() {
  const keyboardOpen = useKeyboardOpen();
  const router = useRouter();
  const { t } = useI18n();
  const { state, setProvider } = useStore();

  const provider = state.provider;
  const role = provider?.role ?? 'homestay';
  const isDriver = role === 'driver';
  const copy = ROLE_COPY[role] ?? ROLE_COPY.homestay;
  // Prefer the signed-in person's name even when this device still has an old onboarding draft
  // created by the previous build's demo placeholders.
  const [name, setName] = useState(state.user.name.trim() || provider?.businessName || '');
  const [location, setLocation] = useState(provider?.location ?? '');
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

  // The place the host means, as a point on the map. The text above is only its label: without a
  // pin the listing has no map, no distance and no directions, so a typed string alone is not
  // accepted. A pin comes from a suggestion (`search`) or from the phone's own position (`gps`).
  type Pin = { latitude: number; longitude: number; source: 'search' | 'gps'; label?: string };
  const [pin, setPin] = useState<Pin | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Suggestions as they type, once past three characters (the server refuses fewer and rate
  // limits the rest). Skipped while the text is exactly the label of the suggestion just chosen.
  useEffect(() => {
    const needle = location.trim();
    if ((pin?.source === 'search' && pin.label === location) || needle.length < 3 || !isApiEnabled()) {
      setPlaces([]);
      setSearching(false);
      setSearched(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(() => {
      geocodeSearch(`${needle}, Darjeeling`, controller.signal)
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

  const onLocationText = (v: string) => {
    setLocation(v);
    setLocationError(null);
    // Editing a text that was a suggestion's label means it is no longer that place.
    if (pin?.source === 'search' && pin.label !== v) setPin(null);
  };

  const pickPlace = (place: Place) => {
    if (!inServiceRegion(place)) {
      setLocationError(t('placeOutside'));
      return;
    }
    setLocation(place.label);
    setPin({ latitude: place.latitude, longitude: place.longitude, source: 'search', label: place.label });
    setPlaces([]);
    setSearched(false);
    setLocationError(null);
  };

  const useMyLocation = async () => {
    if (locating) return;
    setLocating(true);
    setLocationError(null);
    try {
      const fix = await captureLivePosition();
      if (!inServiceRegion(fix)) {
        // The phone is somewhere aangan does not operate; a pin there would be refused later.
        setPin(null);
        setLocationError(t('placeOutside'));
        return;
      }
      setPin({ latitude: fix.latitude, longitude: fix.longitude, source: 'gps' });
      setPlaces([]);
    } catch (e) {
      setLocationError((e as Error).message);
    } finally {
      setLocating(false);
    }
  };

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
          <Field
            label={t('fieldLocation')}
            value={location}
            placeholder={t(copy.location)}
            onChange={onLocationText}
            trailing="📍"
            trailingLabel={t('placeUseMine')}
            trailingBusy={locating}
            onTrailingPress={() => void useMyLocation()}
            invalid={err('setupMissingLocation') || err('setupMissingPin')}
          />
          {places.map((place) => (
            <Touch
              key={`${place.latitude},${place.longitude}`}
              accessibilityRole="button"
              accessibilityLabel={place.label}
              onPress={() => pickPlace(place)}
              style={styles.placeRow}
            >
              <Txt size={13} color={colors.text} numberOfLines={1}>
                📍 {place.label}
              </Txt>
            </Touch>
          ))}
          <Txt
            size={11.5}
            lineHeight={16}
            color={locationError ? colors.danger : pin ? colors.green : colors.textFaint}
            style={{ marginTop: 6, marginLeft: 4 }}
          >
            {locationError
              ? locationError
              : locating
                ? t('placeLocating')
                : pin
                  ? t('placePinned', { lat: pin.latitude.toFixed(4), lng: pin.longitude.toFixed(4) })
                  : searching
                    ? t('placeSearching')
                    : searched && places.length === 0
                      ? t('placeNone')
                      : t('placeHint')}
          </Txt>
          <Field
            label={isDriver ? t('fieldDescriptionDriver') : t('fieldDescription')}
            value={description}
            placeholder={t(copy.description)}
            onChange={setDescription}
            multiline
            invalid={err('setupMissingDescription')}
          />

          <Field
            label={role === 'homestay' ? t('fieldStartingPriceHomestay') : t('fieldStartingPrice')}
            value={price}
            onChange={(v) => setPrice(v.replace(/[^0-9]/g, ''))}
            keyboard="numeric"
            invalid={err('setupMissingPrice')}
          />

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

          <Slab style={{ marginTop: 13 }}>{isDriver ? t('fieldPhotosDriver') : t('fieldPhotos')}</Slab>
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

          <Txt size={11.5} lineHeight={17} color={colors.textFaint} style={{ marginTop: 10 }}>
            {t('verifyNote48')}
          </Txt>
        </ScrollView>

        <View style={[styles.footer, keyboardOpen && styles.footerTyping]}>
          <PrimaryButton label={`${t('saveContinue')} →`} onPress={next} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Field({
  label,
  value,
  placeholder,
  onChange,
  trailing,
  trailingLabel,
  trailingBusy,
  onTrailingPress,
  keyboard,
  multiline,
  invalid,
  autoCapitalize,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
  trailing?: string;
  /** When `onTrailingPress` is set the trailing glyph is a button, described by this. */
  trailingLabel?: string;
  trailingBusy?: boolean;
  onTrailingPress?: () => void;
  keyboard?: 'default' | 'email-address' | 'numeric';
  multiline?: boolean;
  invalid?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'characters';
}) {
  return (
    <Card style={[styles.field, invalid && styles.fieldInvalid]}>
      <View style={{ flex: 1 }}>
        <Slab size={10}>{label}</Slab>
        <TextInput
          value={value}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          onChangeText={onChange}
          accessibilityLabel={label}
          keyboardType={keyboard ?? 'default'}
          autoCapitalize={autoCapitalize ?? (keyboard === 'email-address' ? 'none' : 'sentences')}
          multiline={multiline}
          numberOfLines={multiline ? 3 : 1}
          style={[styles.input, multiline && styles.inputMulti]}
        />
      </View>
      {trailing && onTrailingPress ? (
        <Touch
          accessibilityRole="button"
          accessibilityLabel={trailingLabel ?? trailing}
          onPress={onTrailingPress}
          disabled={trailingBusy}
          hitSlop={10}
          style={styles.trailingBtn}
        >
          {trailingBusy ? <ActivityIndicator size="small" color={colors.green} /> : <Txt size={18}>{trailing}</Txt>}
        </Touch>
      ) : trailing ? (
        <Txt size={16}>{trailing}</Txt>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  placeRow: {
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: radius.chip,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  trailingBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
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
  fieldInvalid: { borderColor: colors.danger, borderWidth: 1.5 },
  inputMulti: { minHeight: 58, textAlignVertical: 'top' },
  nextStepCard: { marginTop: 7, paddingHorizontal: 14, paddingVertical: 11 },
  photoOverlay: {
    position: 'absolute', bottom: 10, right: 10, backgroundColor: 'rgba(23,33,27,0.78)',
    borderRadius: radius.chip, paddingHorizontal: 12, paddingVertical: 7,
  },
  footer: { paddingHorizontal: 24, paddingBottom: 70, paddingTop: 8 },
  // The lift is for the bottom of the screen; with the keyboard up it only hides the field.
  footerTyping: { paddingBottom: 12 },
});
