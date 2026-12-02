import { Redirect, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AgText, Box, Button, FieldError, Icon, Press, TextArea, TextField, useAg } from '@/ag';
import { createListing, providerBookings, updateListing, uploadListingImage } from '@/api/endpoints';
import { Body, LocationCard, Screen, ScreenHeader } from '@/components';
import { useI18n, type StringKey } from '@/i18n';
import { nearestAreaLabel } from '@/lib/hostQuickFill';
import { isValidPhone, last10, SETUP_KEY_STEP, setupMissing, setupStepsFor, type SetupStep } from '@/lib/setupForm';
import { normaliseVehicleNumber, VEHICLE_TYPE_MAX_LENGTH } from '@/lib/vehicle';
import { PickCancelled, pickImage } from '@/media/pick';
import { AreasPicker, type Area } from '@/provider/AreasPicker';
import { hasPlaceToVerify, readMapsLink, type PhoneFix } from '@/provider/listingLocation';
import { clearOnboardingAreas, getOnboardingAreas, setOnboardingAreas } from '@/provider/onboardingAreas';
import { clearOnboardingLocationCheck, setOnboardingLocationCheck, takeOnboardingLocationError } from '@/provider/onboardingLocation';
import { clearOnboardingPhoto, getOnboardingPhoto, setOnboardingPhoto } from '@/provider/onboardingPhoto';
import { usePlacePicker } from '@/provider/form/PlaceField';
import { DescriptionChips, HelpWhatsApp, PriceChips } from '@/provider/form/QuickFill';
import { roleCopy } from '@/provider/form/roleCopy';
import { clearSetupDraft, getAnySetupDraft, getSetupDraft, saveSetupDraft } from '@/provider/form/setupDraft';
import { NextButton, TYPE_ICON, WizardFrame, WizChip } from '@/provider/form/Wizard';
import { useStore } from '@/state/store';

/** Highest price the stepper goes to; the same ceiling as setupForm's price rule. */
const MAX_PRICE = 100000;

/**
 * Host sign-up, steps 2 on: the website's one-question-per-screen wizard
 * (frontend/src/components/provider/onboard/wizard/HostWizard.tsx), after the type picked on
 * /provider/join. Where is it → your name and WhatsApp number → what you give (the description,
 * a driver's vehicle, the photo) → the price (and UPI) → a driver's pickup areas → Travellers will
 * see this → Your listing is up.
 *
 * Nothing is paid here: "Put my listing up" registers the business on its free start (store
 * registerProvider, mode 'free'), and the yearly pass is offered on the dashboard afterwards.
 * The answers are kept in setupDraft for this app run, so going back to the type screen or out to
 * sign in loses nothing.
 */
export default function ProviderSetup() {
  const router = useRouter();
  const { t } = useI18n();
  const { c } = useAg();
  const { state, setProvider, registerProvider, activatePlan, setMode, usingApi } = useStore();

  const provider = state.provider;
  // Signing in at the review can leave no local provider (a new host has no server row yet), but
  // the answers are still in the draft: rebuild the provider from it instead of starting over.
  const [orphan] = useState(() => (state.provider ? null : getAnySetupDraft()));
  const role = provider?.role ?? orphan?.role ?? 'homestay';
  useEffect(() => {
    if (!state.provider && orphan) setProvider({ role: orphan.role, businessName: orphan.name, location: orphan.location, upi: orphan.upi, planActive: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orphan, state.provider]);
  const isDriver = role === 'driver';
  const isPerson = role === 'driver' || role === 'guide';
  const copy = roleCopy(role);
  const steps = setupStepsFor(role);
  // Homestays, cafes and shops have a place to confirm at sign-up (sent as `location_check`).
  const hasPlace = hasPlaceToVerify(role);

  // Read once: the answers given before (this app run), for this business type.
  const [saved] = useState(() => getSetupDraft(role));
  const [step, setStep] = useState<SetupStep | 'done'>(saved?.step && saved.step !== 'type' ? saved.step : 'place');
  // A driver or guide lists under their own name; a homestay, cafe or shop under the business's.
  const [name, setName] = useState(
    saved?.name ?? (isPerson ? state.user.name.trim() || provider?.businessName || '' : provider?.businessName || '')
  );
  const [phone, setPhone] = useState(saved?.phone ?? last10(state.user.phone));
  const [upi, setUpi] = useState(saved?.upi ?? provider?.upi ?? '');
  // Required by POST /api/providers/onboard, and the first thing a guest reads about a place.
  const [description, setDescription] = useState(saved?.description ?? '');
  // Without one the first listing goes live at ₹0, and a guest could book it.
  const [price, setPrice] = useState(saved?.price ?? '');
  // A driver's vehicle, and the number on its plate — the verification photo is checked against it.
  const [vehicle, setVehicle] = useState(saved?.vehicle ?? '');
  const [vehicleNumber, setVehicleNumber] = useState(saved?.vehicleNumber ?? '');
  // Where a driver picks travellers up (optional: their base counts already), sent in `extras.areas`.
  const [areas, setAreas] = useState<Area[]>(() => getOnboardingAreas());
  const [photo, setPhoto] = useState(saved?.photo ?? getOnboardingPhoto()?.dataUrl ?? '');
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // The place the host means: a label plus a pin on the map, shared with the listing editor.
  const place = usePlacePicker(saved?.location ?? provider?.location ?? '', saved?.pin ?? null);
  const location = place.location;
  const pin = place.pin;

  // An optional Google Maps link, which also moves the pin there, and the phone's own reading when
  // the host used their location, kept as read (with its accuracy) even if the pin moves after.
  const [mapsUrl, setMapsUrl] = useState(saved?.mapsUrl ?? '');
  const [linkState, setLinkState] = useState<'' | 'reading' | 'ok' | 'bad'>('');
  const [gps, setGps] = useState<PhoneFix | null>(saved?.gps ?? null);

  const [err, setErr] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  // The step that can fix what the server refused at "Put my listing up" (a name, the place).
  const [fixAt, setFixAt] = useState<SetupStep | null>(null);
  // A step opened from the review card's Edit: its button goes straight back to the review.
  const [toReview, setToReview] = useState(false);
  const [busy, setBusy] = useState(false);
  // Why the place could not be confirmed at sign-up (it can be, on the listing's page).
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const scroller = useRef<ScrollView>(null);

  useEffect(() => {
    if (pin?.source === 'gps' && typeof pin.accuracy === 'number') {
      setGps({ latitude: pin.latitude, longitude: pin.longitude, accuracy: Math.round(pin.accuracy), mocked: pin.mocked });
    }
  }, [pin]);

  useEffect(() => {
    const link = mapsUrl.trim();
    if (!hasPlace || link.length < 8) {
      setLinkState('');
      return;
    }
    setLinkState('reading');
    const controller = new AbortController();
    const timer = setTimeout(() => {
      readMapsLink(link, controller.signal)
        .then((p) => {
          if (controller.signal.aborted) return;
          const label = place.location.trim() ? place.location : (nearestAreaLabel(p.latitude, p.longitude) ?? '');
          place.reset(label, { latitude: p.latitude, longitude: p.longitude, source: 'saved', label });
          setLinkState('ok');
        })
        .catch(() => {
          if (!controller.signal.aborted) setLinkState('bad');
        });
    }, 600);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // Only the pasted link starts a read; `place.reset` is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapsUrl, hasPlace]);

  // Signed in on the way (at "Put my listing up"): their number fills an empty WhatsApp field.
  useEffect(() => {
    if (!phone && state.user.phone) setPhone(last10(state.user.phone));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.user.phone]);

  // Keep the answers for this app run, until the listing is up.
  useEffect(() => {
    if (step === 'done' || !provider) return;
    saveSetupDraft({ role, step, name, phone, location, pin, mapsUrl, gps, description, price, upi, vehicle, vehicleNumber, photo });
  }, [role, step, name, phone, location, pin, mapsUrl, gps, description, price, upi, vehicle, vehicleNumber, photo, provider]);

  const i = step === 'done' ? steps.length : Math.max(1, steps.indexOf(step));
  const missing: StringKey[] = setupMissing({ name, location, pin, description, price, upi, isDriver, vehicleNumber });
  const bad = (k: StringKey) => showErrors && missing.includes(k);

  /** What the step still needs, in the words its error line uses ('' when it is complete). */
  const problemAt = (s: SetupStep): string => {
    const keys = missing.filter((k) => SETUP_KEY_STEP[k as keyof typeof SETUP_KEY_STEP] === s);
    if (keys.length) return `${t('setupMissingPrefix')} ${keys.map((k) => t(k)).join(', ')}`;
    if (s === 'name' && !isValidPhone(phone)) return t('wzBadPhone');
    return '';
  };

  const goTo = (s: SetupStep | 'done', error = '') => {
    setErr(error);
    setShowErrors(!!error);
    setFixAt(null);
    if (s === 'review' || s === 'done') setToReview(false);
    setStep(s);
    scroller.current?.scrollTo({ y: 0, animated: false });
  };
  const edit = (s: SetupStep) => {
    setToReview(true);
    goTo(s);
  };
  const next = () => {
    if (step === 'done' || step === 'review') return;
    const problem = problemAt(step);
    if (problem) {
      setShowErrors(true);
      setErr(problem);
      return;
    }
    goTo(toReview ? 'review' : steps[i + 1]);
  };
  const toDashboard = () => {
    setMode('provider');
    router.replace('/(provider)/dashboard');
  };
  // Back is one question back, as on the website; from the first one here, the type screen.
  const back = () => {
    if (busy) return;
    if (step === 'done') toDashboard();
    // A cold start (after sign-in, or a restored screen) has nothing behind it: go to the type screen.
    else if (i <= 1) (router.canGoBack() ? router.back() : router.replace('/provider/join'));
    else goTo(steps[i - 1]);
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (step !== 'done' && i <= 1) return false;
      back();
      return true;
    });
    return () => sub.remove();
  });

  const choosePhoto = async () => {
    setPhotoError(null);
    setPickingPhoto(true);
    try {
      const file = await pickImage();
      setPhoto(file.dataUrl);
      setOnboardingPhoto(file);
    } catch (e) {
      if (!(e instanceof PickCancelled)) setPhotoError((e as Error).message);
    } finally {
      setPickingPhoto(false);
    }
  };
  const removePhoto = () => {
    setPhoto('');
    setOnboardingPhoto(null);
  };

  /** "Put my listing up": register on the free start, then the photo onto the first listing. */
  const submit = async () => {
    if (busy || !provider) return;
    // Anything still missing sends the host to the question that asks it.
    for (const s of steps) {
      const problem = problemAt(s);
      if (problem) {
        goTo(s, problem);
        return;
      }
    }
    setProvider({ ...provider, businessName: name.trim(), location: location.trim(), upi: upi.trim() });
    setOnboardingAreas(isDriver ? areas : []);
    setOnboardingLocationCheck(hasPlace ? { mapsUrl, fix: gps } : null);

    if (!usingApi) {
      // Demo path — no server to register against.
      activatePlan();
      clearSetupDraft();
      setMode('provider');
      goTo('done');
      return;
    }
    if (!state.signedIn) {
      // The answers wait in setupDraft; signing in comes straight back to this review.
      router.push(`/(onboarding)/login?next=${encodeURIComponent('/provider/setup')}` as never);
      return;
    }

    setBusy(true);
    setErr('');
    try {
      await registerProvider({
        role,
        businessName: name.trim(),
        location: location.trim(),
        upi: upi.trim(),
        description: description.trim(),
        contactPhone: last10(phone),
        priceFrom: Number(price) > 0 ? Number(price) : undefined,
        // The pin picked on the place step, so the listing is on the map from the start.
        latitude: pin?.latitude,
        longitude: pin?.longitude,
        // Only a driver sends these; the server drops them for anyone else.
        vehicle: isDriver ? vehicle.trim() || undefined : undefined,
        vehicleNumber: isDriver ? normaliseVehicleNumber(vehicleNumber) ?? undefined : undefined,
        // No payment at sign-up: the free start, and the pass is offered on the dashboard.
        mode: 'free',
      });
      // The picked photo goes onto the first listing. One that fails to upload must not strand the
      // host here after the sign-up worked: the listing editor is where it gets added then.
      const selectedPhoto = getOnboardingPhoto();
      if (selectedPhoto) {
        try {
          const image = await uploadListingImage(selectedPhoto.dataUrl, selectedPhoto.filename);
          // Registering already published a listing from the profile, so put the photo on that one.
          const existing = (await providerBookings()).listings?.[0];
          if (existing?.id) {
            await updateListing(existing.id, { image });
          } else {
            await createListing({
              title: name.trim(),
              type: role,
              description: description.trim(),
              location: location.trim(),
              price: Number(price) > 0 ? Number(price) : undefined,
              image,
            });
          }
          clearOnboardingPhoto();
        } catch {
          /* kept in memory; the listing editor is where it gets added */
        }
      }
      // The pickup areas and the place check went with the sign-up itself (store registerProvider).
      clearOnboardingAreas();
      clearOnboardingLocationCheck();
      // A place check that failed does not block the sign-up: the done screen says so once.
      setLocationNote(takeOnboardingLocationError());
      clearSetupDraft();
      setMode('provider');
      goTo('done');
    } catch (e) {
      const detail = (e as Error).message || '';
      setErr(detail);
      // The server names the field it refused: offer that step.
      setFixAt(/^(Business name|Name)\b/.test(detail) ? 'name' : /^Location\b/.test(detail) ? 'place' : null);
    } finally {
      setBusy(false);
    }
  };

  // Reached without choosing a business type first (a restored or deep-linked screen): there is
  // no draft to save into, so send them back to pick one.
  if (!state.hydrated) return null;
  if (!provider && step !== 'done' && !orphan) return <Redirect href="/provider/join" />;

  const nextLabel = toReview ? t('wzBackReview') : t('wzNext');
  const cta = (
    <>
      <NextButton label={nextLabel} onPress={next} testID="wz-next" />
      <HelpWhatsApp type={role} name={state.user.name} phone={state.user.phone} />
    </>
  );
  const frame = { total: steps.length, at: i, error: err };
  const fix = fixAt
    ? { label: fixAt === 'place' ? t('wzFixPlace') : t('wzFixName'), onPress: () => goTo(fixAt) }
    : null;

  const nameLabel = role === 'homestay' ? t('wzNmStay') : role === 'cafe' || role === 'shop' ? t('wzNmShop') : t('wzName');
  const descLabel = role === 'driver' ? t('wzDescService') : role === 'guide' ? t('fieldDescriptionGuide') : t('wzDescPlace');
  const priceTitle = isPerson ? t('wzPrDay') : role === 'homestay' ? t('wzPrStay') : t('wzPrFrom');
  const priceUnit = isPerson ? t('wzDay') : role === 'homestay' ? t('wzPersonNight') : '';
  const phoneBad = phone.length === 10 && !isValidPhone(phone);

  let body: React.ReactNode = null;
  if (step === 'place') {
    body = (
      <WizardFrame {...frame} title={t('wzWhere')} sub={hasPlace ? t('wzWhereSubLink') : t('wzWhereSub')} cta={cta} testID="wz-step-place">
        {/* 1. The Google Maps link first: it sets the exact pin and confirms the place. */}
        {hasPlace ? (
          <>
            <View style={{ gap: 6 }}>
              <View style={styles.labelRow}>
                <AgText variant="label">{t('wzLinkLabel')}</AgText>
                <View style={[styles.rec, { backgroundColor: c.rTint }]}>
                  <AgText variant="tag" color={c.r} style={{ fontFamily: 'NotoSans_600SemiBold' }}>{t('wzLinkTag')}</AgText>
                </View>
              </View>
              <TextField
                value={mapsUrl}
                onChangeText={setMapsUrl}
                placeholder="https://maps.app.goo.gl/..."
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel={t('wzLinkLabel')}
                hint={linkState === 'reading' ? t('lvWzLinkReading') : linkState === 'ok' ? t('lvWzLinkOk') : t('wzLinkHow')}
                error={linkState === 'bad' ? t('lvWzLinkBad') : undefined}
                style={{ borderColor: linkState === 'bad' ? c.fail : c.blush2 }}
                testID="wz-maps-link"
              />
            </View>
            <View style={styles.or} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={[styles.orLine, { backgroundColor: c.hairline }]} />
              <AgText variant="meta">{t('wzOrFind')}</AgText>
              <View style={[styles.orLine, { backgroundColor: c.hairline }]} />
            </View>
          </>
        ) : null}
        {/* 2. Find it: search and My location side by side, matches right under the search. */}
        <View style={{ gap: 8 }}>
          <View style={styles.locRow}>
            <View style={[styles.search, { borderColor: bad('setupMissingLocation') ? c.fail : c.hairline, backgroundColor: c.surface }]}>
              <Icon name="search" size={18} color={c.r} />
              <TextInput
                value={location}
                onChangeText={place.onText}
                placeholder={t('wzFind')}
                placeholderTextColor={c.inkMuted}
                accessibilityLabel={t('wzFind')}
                autoCorrect={false}
                style={[styles.searchInput, { color: c.inkStrong }]}
                testID="wz-place-search"
              />
            </View>
            <Button
              label={place.locating ? t('wzLocating') : t('wzMyLoc')}
              icon={place.locating ? <ActivityIndicator size="small" color={c.r} /> : 'locate'}
              onPress={() => void place.useMine()}
              disabled={place.locating}
              style={[styles.myLoc, { borderColor: c.blush2 }]}
              testID="location-here"
            />
          </View>
          {place.places.length > 0 ? (
            <View style={styles.chips}>
              {place.places.map((p) => (
                <WizChip key={`${p.latitude},${p.longitude}`} icon="pin" label={p.label} onPress={() => place.pick(p)} testID={`wz-place-${p.label}`} />
              ))}
            </View>
          ) : null}
          {place.searching ? <AgText variant="small">{t('placeSearching')}</AgText> : null}
          {!place.searching && place.searched && place.places.length === 0 ? <AgText variant="small">{t('wzNone')}</AgText> : null}
          <FieldError>{place.error}</FieldError>
          {!pin ? (
            <View style={styles.locHint} testID="wz-loc-hint">
              <Icon name="locate" size={16} color={c.r} />
              <AgText variant="small" style={{ flex: 1 }}>{t('wzLocHint')}</AgText>
            </View>
          ) : null}
        </View>
        {/* 3. Check it: the picked place and its pin. */}
        {pin ? (
          <View style={{ gap: 8 }} testID="wz-place-picked">
            <LocationCard latitude={pin.latitude} longitude={pin.longitude} label={location || t('wzPlaceName')} verified={pin.verified === true} />
            <View style={styles.meta}>
              {typeof pin.accuracy === 'number' ? (
                <AgText variant="small" color={pin.accuracy > 100 ? c.inkStrong : undefined}>
                  {pin.accuracy > 100 ? t('wzLocWeak', { m: Math.round(pin.accuracy) }) : t('wzLocAcc', { m: Math.round(pin.accuracy) })}
                </AgText>
              ) : null}
              <AgText variant="small" testID="wz-place-ll" style={{ fontVariant: ['tabular-nums'] }}>
                {pin.latitude.toFixed(5)}, {pin.longitude.toFixed(5)}
              </AgText>
            </View>
          </View>
        ) : null}
      </WizardFrame>
    );
  } else if (step === 'name') {
    body = (
      <WizardFrame {...frame} title={t('wzWho')} fix={fix} cta={cta} testID="wz-step-name">
        <TextField
          label={nameLabel}
          value={name}
          onChangeText={setName}
          placeholder={t(copy.name)}
          maxLength={120}
          style={bad('setupMissingName') ? { borderColor: c.fail } : undefined}
          testID="wz-name"
        />
        <TextField
          label={t('wzPhone')}
          value={phone}
          onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))}
          keyboardType="number-pad"
          maxLength={10}
          autoComplete="tel"
          hint={t('wzPhoneHint')}
          error={phoneBad ? t('wzBadPhone') : undefined}
          testID="onboard-phone"
        />
      </WizardFrame>
    );
  } else if (step === 'extras') {
    body = (
      <WizardFrame {...frame} title={t('wzOffers')} cta={cta} testID="wz-step-extras">
        {isDriver ? (
          <>
            <TextField
              label={t('wzVehicle')}
              value={vehicle}
              placeholder={t('setupVehiclePh')}
              onChangeText={(v) => setVehicle(v.slice(0, VEHICLE_TYPE_MAX_LENGTH))}
              testID="wz-vehicle"
            />
            <TextField
              label={t('wzVehicleNumber')}
              value={vehicleNumber}
              placeholder={t('setupVehicleNumberPh')}
              onChangeText={(v) => setVehicleNumber(v.toUpperCase())}
              autoCapitalize="characters"
              style={bad('setupMissingVehicleNumber') ? { borderColor: c.fail } : undefined}
              testID="wz-plate"
            />
          </>
        ) : null}
        <DescriptionChips type={role} text={description} place={location} onChange={setDescription} />
        <TextArea
          label={descLabel}
          value={description}
          onChangeText={setDescription}
          placeholder={t(copy.description)}
          style={bad('setupMissingDescription') ? { borderColor: c.fail } : undefined}
          testID="wz-description"
        />
        {/* Photos: the app takes one at sign-up, the cover; more go on the listing after. */}
        <Box style={{ gap: 10 }} testID="wz-photos">
          <View style={styles.photosHead}>
            <AgText variant="boxTitle">{t('wzPhotos')}</AgText>
            <View style={styles.stat}>
              {photo ? <Icon name="check" size={14} color={c.r} /> : null}
              <AgText variant="hint" color={photo ? c.r : c.inkMuted} style={{ fontFamily: 'NotoSans_600SemiBold' }}>
                {photo ? t('wzPhotoAdded') : t('wzPhotos0')}
              </AgText>
            </View>
          </View>
          <View style={styles.grid3}>
            {photo ? (
              <Press
                accessibilityRole="button"
                accessibilityLabel={t('changePhoto')}
                onPress={() => void choosePhoto()}
                disabled={pickingPhoto}
                style={[styles.cell, { backgroundColor: c.creme2 }]}
                testID="wz-photo"
              >
                <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                {/* White on a dark scrim over the photo. */}
                <View style={styles.cover}>
                  <AgText variant="tag" color="#FFFFFF" style={{ fontFamily: 'NotoSans_600SemiBold' }}>{t('wzCover')}</AgText>
                </View>
                <Press accessibilityRole="button" accessibilityLabel={t('wzRemove')} onPress={removePhoto} hitSlop={8} style={styles.x} testID="wz-photo-remove">
                  <Icon name="close" size={16} color="#FFFFFF" />
                </Press>
              </Press>
            ) : (
              <Press
                accessibilityRole="button"
                accessibilityLabel={t('addPhoto')}
                onPress={() => void choosePhoto()}
                disabled={pickingPhoto}
                style={[styles.cell, styles.add, { borderColor: c.r }]}
                testID="wz-photo-add"
              >
                {pickingPhoto ? <ActivityIndicator color={c.r} /> : <Icon name="plus" size={22} color={c.r} />}
                <AgText variant="hint" color={c.r} style={{ fontFamily: 'NotoSans_600SemiBold', textAlign: 'center' }}>
                  {pickingPhoto ? t('uploadingPhoto') : t('addPhoto')}
                </AgText>
              </Press>
            )}
          </View>
          <AgText variant="small">{t('setupPhotoNote')}</AgText>
          <FieldError>{photoError}</FieldError>
        </Box>
      </WizardFrame>
    );
  } else if (step === 'price') {
    const n = Number(price) || 0;
    const bump = (by: number) => setPrice(String(Math.min(MAX_PRICE, Math.max(0, n + by))));
    body = (
      <WizardFrame {...frame} title={priceTitle} cta={cta} testID="wz-step-price">
        <Box style={{ gap: 8 }}>
          <View style={styles.stepper}>
            <Press accessibilityRole="button" accessibilityLabel={t('wzMinus')} onPress={() => bump(-100)} hitSlop={4} style={[styles.round, { backgroundColor: c.rTint }]}>
              <AgText variant="section" color={c.r}>−</AgText>
            </Press>
            <View style={styles.priceEdit}>
              <AgText style={[styles.priceText, { color: c.r }]}>₹</AgText>
              <TextInput
                value={price}
                onChangeText={(v) => setPrice(v.replace(/[^0-9]/g, '').slice(0, 6))}
                keyboardType="number-pad"
                accessibilityLabel={t('wzPrice')}
                style={[styles.priceText, styles.priceInput, { color: c.r, borderBottomColor: bad('setupMissingPrice') ? c.fail : c.blush2 }]}
                testID="onboard-price"
              />
            </View>
            <Press accessibilityRole="button" accessibilityLabel={t('wzPlus')} onPress={() => bump(100)} hitSlop={4} style={[styles.round, { backgroundColor: c.rTint }]}>
              <AgText variant="section" color={c.r}>+</AgText>
            </Press>
          </View>
          <AgText variant="small" style={{ textAlign: 'center' }}>{t('wzPrEditS')}</AgText>
        </Box>
        <PriceChips type={role} value={price} onPick={setPrice} />
        <TextField
          label={t('wzUpi')}
          value={upi}
          onChangeText={setUpi}
          placeholder="e.g. yourname@bank"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          hint={t('quickUpiLater')}
          style={bad('setupMissingUpi') ? { borderColor: c.fail } : undefined}
          testID="wz-upi"
        />
      </WizardFrame>
    );
  } else if (step === 'areas') {
    body = (
      <WizardFrame
        {...frame}
        title={t('areasTitle')}
        sub={`${t('areasSub', { place: location.trim() })} ${t('areasOptional')}`}
        cta={cta}
        testID="wz-step-areas"
      >
        <AreasPicker areas={areas} onChange={setAreas} base={pin ? { lat: pin.latitude, lng: pin.longitude } : null} testID="setup-areas" />
      </WizardFrame>
    );
  } else if (step === 'review') {
    const from = Number(price) || 0;
    const editChips: [SetupStep, string][] = [
      ['name', t('wzEditName')],
      ['place', t('wzEditPlace')],
      ['extras', t('wzEditPhotos')],
      ['price', t('wzEditPrice')],
    ];
    body = (
      <WizardFrame
        {...frame}
        title={t('wzReview')}
        fix={fix}
        testID="wz-step-review"
        cta={
          <>
            <NextButton label={busy ? t('wzLoading') : t('wzPut')} onPress={() => void submit()} disabled={busy} testID="onboard-submit" />
            <HelpWhatsApp type={role} name={state.user.name} phone={state.user.phone} />
          </>
        }
      >
        {/* One card: the listing as it shows in search, then its parts, each labelled. */}
        <View style={[styles.review, { borderColor: c.hairline, backgroundColor: c.surface }]} testID="wz-review-card">
          <View style={styles.card}>
            <View style={[styles.pic, { backgroundColor: c.creme2 }]}>
              {photo ? (
                <>
                  <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  <View style={styles.picTag}>
                    <Icon name={TYPE_ICON[role]} size={14} color="#FFFFFF" />
                  </View>
                </>
              ) : (
                <Icon name={TYPE_ICON[role]} size={36} color={c.r} />
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <AgText variant="lead">{name.trim()}</AgText>
              <AgText variant="small">{location.trim()}</AgText>
              {from > 0 ? (
                <AgText variant="lead">
                  ₹{from.toLocaleString('en-IN')} {priceUnit ? <AgText variant="small">{priceUnit}</AgText> : null}
                </AgText>
              ) : null}
            </View>
          </View>
          {/* Last-minute changes: each opens its step and comes straight back here. */}
          <View style={styles.rvEdit} testID="wz-review-edits">
            {editChips.map(([to, label]) => (
              <WizChip key={to} label={label} onPress={() => edit(to)} testID={`wz-edit-${to}`} />
            ))}
          </View>
          <ReviewPart title={descLabel} onEdit={() => edit('extras')} testID="description">
            <AgText variant="body">{description.trim()}</AgText>
          </ReviewPart>
          {isDriver && (vehicle.trim() || vehicleNumber.trim()) ? (
            <ReviewPart title={t('wzVehicle')} onEdit={() => edit('extras')} testID="vehicle">
              <AgText variant="body">{[vehicle.trim(), normaliseVehicleNumber(vehicleNumber) ?? ''].filter(Boolean).join(' · ')}</AgText>
            </ReviewPart>
          ) : null}
          {isDriver && areas.length > 0 ? (
            <ReviewPart title={t('wzRvAreas')} onEdit={() => edit('areas')} testID="areas">
              <View style={styles.facts} testID="wz-review-areas">
                {areas.map((a) => (
                  <View key={a.name} style={[styles.fact, { backgroundColor: c.blush }]}>
                    <Icon name="pin" size={16} color={c.r} />
                    <AgText variant="small" color={c.inkStrong}>{a.name}</AgText>
                  </View>
                ))}
              </View>
            </ReviewPart>
          ) : null}
          {upi.trim() ? (
            <ReviewPart title={t('wzUpi')} onEdit={() => edit('price')} testID="upi">
              <AgText variant="body" color={c.inkMuted}>{upi.trim()}</AgText>
            </ReviewPart>
          ) : null}
          <ReviewPart title={t('wzRvPhone')} onEdit={() => edit('name')} testID="phone">
            <AgText variant="body" color={c.inkMuted}>+91 {phone}</AgText>
          </ReviewPart>
        </View>
        <AgText variant="small">{t('verifyNote48')}</AgText>
      </WizardFrame>
    );
  } else if (step === 'done') {
    body = (
      <View style={{ gap: 16, paddingTop: 8 }} testID="wz-done">
        {/* The place could not be confirmed at sign-up: it can be, on the listing's page. */}
        {locationNote ? (
          <Box tone="blush" flat testID="wz-location-note">
            <AgText variant="body" color={c.inkStrong}>{t('lvSignupNote', { reason: locationNote })}</AgText>
          </Box>
        ) : null}
        <Box tone="blush" style={styles.done} testID="wz-done-card">
          <View style={[styles.big, { borderColor: c.r, backgroundColor: c.blush }]}>
            <Icon name="party" size={32} color={c.r} />
          </View>
          <AgText variant="question" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
            {t('wzInTitle')}
          </AgText>
          <AgText variant="body" style={{ textAlign: 'center', fontSize: 16, lineHeight: 24 }}>{t('wzInBody')}</AgText>
          <Button variant="primary" go label={t('wzBiz')} onPress={toDashboard} style={styles.doneBtn} testID="wz-dashboard" />
          <Button
            go
            icon="plus"
            label={isDriver ? t('wzAddVeh') : t('wzAddProp')}
            onPress={() => {
              setMode('provider');
              router.replace('/provider/listing-editor');
            }}
            style={styles.doneBtn}
            testID="wz-another"
          />
        </Box>
      </View>
    );
  }

  return (
    <Screen>
      <ScreenHeader onBack={back} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Body ref={scroller} contentContainerStyle={styles.page}>
          {body}
        </Body>
      </KeyboardAvoidingView>
    </Screen>
  );
}

/** A labelled part of the review card, with an Edit that opens its step and comes back. */
function ReviewPart({ title, onEdit, testID, children }: { title: string; onEdit: () => void; testID: string; children: React.ReactNode }) {
  const { t } = useI18n();
  const { c } = useAg();
  return (
    <View style={[styles.part, { borderTopColor: c.hairline }]}>
      <View style={styles.partHead}>
        <AgText variant="eyebrow" accessibilityRole="header" style={{ flex: 1 }}>{title}</AgText>
        <Button variant="text" size="sm" label={t('edit')} onPress={onEdit} testID={`wz-edit-part-${testID}`} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 8 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rec: { paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  orLine: { flex: 1, height: 1 },
  locRow: { flexDirection: 'row', gap: 8 },
  search: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, paddingHorizontal: 16, borderRadius: 26, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, fontFamily: 'NotoSans_400Regular', fontSize: 15, padding: 0 },
  myLoc: { height: 52, minHeight: 52, paddingLeft: 16, paddingRight: 16, flexShrink: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  locHint: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, rowGap: 4 },
  photosHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  grid3: { flexDirection: 'row', gap: 8 },
  cell: { width: '31.5%', aspectRatio: 1, borderRadius: 12, overflow: 'hidden' },
  add: { alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderStyle: 'dashed', padding: 6 },
  cover: { position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.55)' },
  x: { position: 'absolute', right: 6, top: 6, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  priceEdit: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  priceText: { fontFamily: 'NotoSans_600SemiBold', fontSize: 28, lineHeight: 34 },
  priceInput: { minWidth: 130, paddingVertical: 2, paddingHorizontal: 0, borderBottomWidth: 2, textAlign: 'center' },
  review: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10 },
  pic: { width: 104, height: 104, borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  picTag: { position: 'absolute', left: 6, bottom: 6, width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  rvEdit: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 14 },
  part: { gap: 8, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1 },
  partHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 32 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 10, paddingRight: 12, paddingVertical: 4, borderRadius: 999 },
  done: { alignItems: 'center', gap: 12, paddingVertical: 28, paddingHorizontal: 12 },
  big: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  doneBtn: { width: 260, maxWidth: '100%', alignSelf: 'center', paddingRight: 6 },
});
