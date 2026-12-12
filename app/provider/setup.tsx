import type { ScrollViewInstance } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { AgText, Box, Button, Chip, FieldError, Icon, Press, TextField, useAg } from '@/ag';
import { ApiError } from '@/api/client';
import { reverseGeocode, uploadListingImage } from '@/api/endpoints';
import { addListing, verifyAddedListingLocation } from '@/api/hostListings';
import { Body, Screen, ScreenHeader } from '@/components';
import type { ProviderRoleId } from '@/data/content';
import { useI18n, type StringKey } from '@/i18n';
import { costForTwo } from '@/lib/cafePrice';
import { nearestAreaLabel } from '@/lib/hostQuickFill';
import { setLoginPrefill } from '@/lib/loginPrefill';
import {
  capPrice,
  defaultPrice,
  describeListing,
  firstRoom,
  isValidPhone,
  last10,
  listedItems,
  inListingRegion,
  listedRooms,
  locationCheckFor,
  MAX_PRICE,
  NAME_MAX,
  offerLabels,
  PRESETS,
  setupStepsFor,
  startingPrice,
  stepProblem,
  wizardExtras,
  type HostType,
  type SetupStep,
  type StepProblem,
  type WizDish,
  type WizRoom,
} from '@/lib/setupForm';
import { PickCancelled, pickImage } from '@/media/pick';
import { AreasPicker, MAX_AREAS, type Area } from '@/provider/AreasPicker';
import { COVER_SHOWN, coverPlacesNear } from '@/provider/coverPlaces';
import { hasPlaceToVerify, readMapsLink, type PhoneFix } from '@/provider/listingLocation';
import { clearOnboardingAreas, getOnboardingAreas, setOnboardingAreas } from '@/provider/onboardingAreas';
import { clearOnboardingLocationCheck, setOnboardingLocationCheck, takeOnboardingLocationError } from '@/provider/onboardingLocation';
import { clearOnboardingPhoto, hostedPhoto, isLocalPhoto } from '@/provider/onboardingPhoto';
import { usePlacePicker } from '@/provider/form/PlaceField';
import { HelpWhatsApp, useHostSignupInfo } from '@/provider/form/QuickFill';
import { clearSetupDraft, getAnySetupDraft, getSetupAgreed, getSetupDraft, saveSetupDraft } from '@/provider/form/setupDraft';
import { NameArt, sceneFor } from '@/provider/form/NameArt';
import { WhereArt } from '@/provider/form/WhereArt';
import { PinMap } from '@/provider/form/PinMap';
import { ConsentCheck, TypeTiles } from '@/provider/form/TypeTiles';
import { NextButton, TYPE_ICON, WIZARD_TYPES, WizardFrame, WizChip } from '@/provider/form/Wizard';
import { CarTypePicker, DeliveryPicker, Fact, MenuEditor, offerKey, OffersPicker, PhotosGrid, ReviewItems, ReviewRooms, RoomsEditor } from '@/provider/form/WizardSteps';
import { useStore } from '@/state/store';

/** The business type's name, as the type tiles say it (the description starts with it). */
const TYPE_TITLE: Record<ProviderRoleId, StringKey> = {
  homestay: 'wzTHomestay',
  driver: 'wzTDriver',
  guide: 'wzTGuide',
  cafe: 'wzTCafe',
  shop: 'wzTShop',
};

/** Each step check's words (the website's ob.wz.* copy). */
const PROBLEM_KEY: Record<Exclude<StepProblem, ''>, StringKey> = {
  agree: 'wzAgreeNeeded',
  noPlace: 'wzNoPlace',
  outside: 'wzLocOutside',
  nameEmpty: 'wzBadName',
  nameShort: 'wzNameShort',
  nameMash: 'wzNameMash',
  nameLong: 'wzNameLong',
  phone: 'wzBadPhone',
  needRoom: 'wzNeedRoom',
  priceRange: 'wzPriceRange',
  needSleeps: 'wzNeedSleeps',
  noPrice: 'wzNPrice',
  needDish: 'wzMnNeed',
  needItem: 'wzShNeed',
};

/**
 * Host sign-up, steps 2 on: the website's one-question-per-screen wizard
 * (frontend/src/components/provider/onboard/wizard/HostWizard.tsx, useHostWizard.ts), after the
 * type and I Agree picked on /provider/join. Where is it → your name and WhatsApp number → what you
 * give and the photos → the rooms (a homestay), the day price (a driver or guide) or the menu /
 * goods (a cafe or shop) → a driver's pickup areas → Travellers will see this → Your listing is up.
 *
 * Nothing is paid here: "Put my listing up" registers the business on its free start (store
 * registerProvider, mode 'free'), with the same body the website posts to /providers/onboard, and
 * the yearly pass is offered on the dashboard afterwards. The answers are kept in setupDraft for
 * this app run, so going back to the type screen or out to sign in loses nothing; photos picked
 * while signed out stay on the phone and go up at "Put my listing up".
 */
export default function ProviderSetupRoute() {
  // `add=1`: another listing for a business that is already live (the website's
  // /provider/onboard?add=1), with `kind=` its type picked already (My listings' "Add another
  // homestay", the website's type=…&step=1). `n` makes "Add another" on the done screen start afresh.
  const params = useLocalSearchParams<{ add?: string; kind?: string; n?: string }>();
  const add = params.add === '1';
  const kind = (WIZARD_TYPES as string[]).includes(String(params.kind)) ? (params.kind as ProviderRoleId) : null;
  return <ProviderSetup key={`${add ? 'add' : 'new'}:${kind ?? ''}:${params.n ?? ''}`} add={add} kind={kind} />;
}

function ProviderSetup({ add, kind }: { add: boolean; kind: ProviderRoleId | null }) {
  const router = useRouter();
  const { t } = useI18n();
  const { c } = useAg();
  const { state, setProvider, registerProvider, activatePlan, setMode, syncProvider, usingApi } = useStore();
  const { grace_bookings } = useHostSignupInfo();

  const provider = state.provider;
  // Signing in at the review can leave no local provider (a new host has no server row yet), but
  // the answers are still in the draft: rebuild the provider from it instead of starting over.
  const [orphan] = useState(() => (state.provider || add ? null : getAnySetupDraft()));
  // Adding a listing: its own type, picked on this screen's first question (or given by `kind`),
  // never the business's own, which stays as it is.
  const [addRole, setAddRole] = useState<ProviderRoleId | null>(() => kind ?? getAnySetupDraft(true)?.role ?? null);
  const [addAgreed, setAddAgreed] = useState(false);
  const role: ProviderRoleId = add ? addRole ?? 'homestay' : provider?.role ?? orphan?.role ?? 'homestay';
  useEffect(() => {
    if (!add && !state.provider && orphan) setProvider({ role: orphan.role, businessName: orphan.name, location: orphan.location, upi: '', planActive: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orphan, state.provider]);
  const isDriver = role === 'driver';
  const isPerson = role === 'driver' || role === 'guide';
  const isFood = role === 'cafe' || role === 'shop';
  const narrow = useWindowDimensions().width < 380;
  const steps = setupStepsFor(role);
  // Homestays, cafes and shops have a place to confirm at sign-up (sent as `location_check`).
  const hasPlace = hasPlaceToVerify(role);

  // Read once: the answers given before (this app run), for this business type.
  const [saved] = useState(() => getSetupDraft(role, add));
  const [step, setStep] = useState<SetupStep | 'done'>(() => {
    // Adding: the type question first, unless the type came with the link (the website's step=1).
    if (add) return kind ? (saved?.step && saved.step !== 'type' ? saved.step : 'place') : saved?.step ?? 'type';
    return saved?.step && saved.step !== 'type' ? saved.step : 'place';
  });
  // A driver or guide lists under their own name; a homestay, cafe or shop under the business's
  // (a new listing of a live business starts with no name, as on the website).
  const [name, setName] = useState(
    saved?.name ??
      (isPerson ? state.user.name.trim() || (add ? '' : provider?.businessName) || '' : add ? '' : provider?.businessName || '')
  );
  const [phone, setPhone] = useState(saved?.phone ?? last10(state.user.phone));
  // A driver's or guide's day price, starting at the middle chip as on the website.
  const [price, setPrice] = useState(saved?.price ?? defaultPrice(role));
  // A homestay always has at least one room to fill in.
  const [rooms, setRooms] = useState<WizRoom[]>(saved?.rooms?.length ? saved.rooms : role === 'homestay' ? [firstRoom(t('wzRStd'))] : []);
  const [menu, setMenu] = useState<WizDish[]>(saved?.menu ?? []);
  const [offers, setOffers] = useState<string[]>(saved?.offers ?? []);
  const [photos, setPhotos] = useState<string[]>(saved?.photos ?? []);
  // A cafe's delivery: 0 = it does not deliver, else how far in metres.
  const [deliveryM, setDeliveryM] = useState<number>(saved?.deliveryM ?? 0);
  // Where a driver picks travellers up (optional: their base counts already), sent in `extras.areas`.
  const [areas, setAreas] = useState<Area[]>(() => saved?.areas ?? getOnboardingAreas());

  // The place the host means: a label plus a pin on the map, shared with the listing editor.
  const place = usePlacePicker(saved?.location ?? (add ? '' : provider?.location ?? ''), saved?.pin ?? null);
  const location = place.location;
  const pin = place.pin;
  // A driver's cover places: nearest the starting point first, twelve shown until "Show more"; the chosen
  // ones (and any saved that are not on the list) always show.
  const [moreCover, setMoreCover] = useState(false);
  const [addingCover, setAddingCover] = useState(false);
  const coverAll = coverPlacesNear(pin ? { lat: pin.latitude, lng: pin.longitude } : null);
  const coverTop = moreCover ? coverAll : coverAll.slice(0, COVER_SHOWN);
  const coverShown = [
    ...coverTop,
    ...areas.filter((a) => !coverTop.some((p) => p.name === a.name)),
  ];
  const coverRest = moreCover ? 0 : coverAll.length - COVER_SHOWN - areas.filter((a) => coverAll.slice(COVER_SHOWN).some((p) => p.name === a.name)).length;

  // An optional Google Maps link, which also moves the pin there, and the phone's own reading when
  // the host used their location, kept as read (with its accuracy) even if the pin moves after.
  const [mapsUrl, setMapsUrl] = useState(saved?.mapsUrl ?? '');
  // 'near': the link only named the place, so its pin is close by, not on the door ('notfound': not
  // even that). Such a link never confirms the place, so it is not sent at "Put my listing up".
  const [linkState, setLinkState] = useState<'' | 'reading' | 'ok' | 'near' | 'bad' | 'notfound' | 'outside'>('');
  const [mapsApprox, setMapsApprox] = useState(saved?.mapsApprox ?? false);
  const verifiableLink = mapsApprox ? '' : mapsUrl;
  const [gps, setGps] = useState<PhoneFix | null>(saved?.gps ?? null);

  const [err, setErr] = useState('');
  // The step that can fix what the server refused at "Put my listing up" (a name, the place).
  const [fixAt, setFixAt] = useState<SetupStep | null>(null);
  // A step opened from the review card's Edit: its button goes straight back to the review.
  const [toReview, setToReview] = useState(false);
  const [busy, setBusy] = useState(false);
  // Why the place could not be confirmed at sign-up (it can be, on the listing's page).
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const scroller = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    if (pin?.source === 'gps' && typeof pin.accuracy === 'number') {
      setGps({ latitude: pin.latitude, longitude: pin.longitude, accuracy: Math.round(pin.accuracy), mocked: pin.mocked });
    }
  }, [pin]);

  // A pin with no name yet (a link or My location away from the known places): its street or area
  // name from the geocoder, as the website names a pin, else "Pinned location".
  useEffect(() => {
    if (!pin || location.trim()) return;
    const controller = new AbortController();
    const fallback = t('wzLocPinned');
    const named = (label: string) => {
      if (!controller.signal.aborted) place.reset(label, { ...pin, label });
    };
    if (!usingApi) named(fallback);
    else reverseGeocode(pin.latitude, pin.longitude, controller.signal).then((n) => named(n || fallback)).catch(() => named(fallback));
    return () => controller.abort();
    // `place.reset` is stable; only a new pin asks again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin?.latitude, pin?.longitude]);

  useEffect(() => {
    const link = mapsUrl.trim();
    if (!hasPlace || link.length < 8) {
      setLinkState('');
      setMapsApprox(false);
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
          setMapsApprox(p.approximate === true);
          setLinkState(p.approximate ? 'near' : 'ok');
        })
        .catch((e: unknown) => {
          if (controller.signal.aborted) return;
          const code = e instanceof ApiError ? e.code : undefined;
          setLinkState(code === 'name_not_found' ? 'notfound' : code === 'outside' ? 'outside' : 'bad');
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
    if (step === 'done' || (add ? !addRole : !provider)) return;
    saveSetupDraft({ role, step, name, phone, location, pin, mapsUrl, mapsApprox, gps, price, rooms, menu, offers, photos, areas, deliveryM }, add);
  }, [role, step, name, phone, location, pin, mapsUrl, mapsApprox, gps, price, rooms, menu, offers, photos, areas, deliveryM, provider, add, addRole]);

  // Adding a listing asks its type here (step 0); a new business asked it on /provider/join.
  const i = step === 'done' ? steps.length : Math.max(add ? 0 : 1, steps.indexOf(step));

  /** A new type for the listing being added: its own price, first room, offers and name (the website's pickType). */
  const pickType = (ty: ProviderRoleId) => {
    setErr('');
    if (ty === addRole) return;
    const person = ty === 'driver' || ty === 'guide';
    setAddRole(ty);
    setPrice(defaultPrice(ty));
    if (ty === 'homestay' && !rooms.length) setRooms([firstRoom(t('wzRStd'))]);
    setOffers([]);
    setName(person ? state.user.name.trim() : '');
  };

  /** What the step still needs, in the website's words ('' when it is complete). */
  const problemAt = (s: SetupStep): string => {
    // Preview builds (no server: the web preview, the test APK) skip the checks so every screen can
    // be walked through for design; a live build still needs each answer before Next.
    if (!usingApi) return '';
    if (add && s === 'type' && !addRole) return t('hxPickOne');
    const problem = stepProblem(s, { role, agreed: add ? addAgreed : getSetupAgreed(), pin, name, phone, price, rooms, menu });
    return problem ? t(PROBLEM_KEY[problem], { max: NAME_MAX }) : '';
  };

  /**
   * The pin dragged or the map tapped: it moves there, outside India with the website's line, and
   * its street name is looked up again (the website's movePin). A GPS reading stays as read.
   */
  const movePin = (latitude: number, longitude: number) => {
    setErr(inListingRegion({ latitude, longitude }) ? '' : t('wzLocOutside'));
    // An empty name asks the geocoder (the effect above) for the new spot's name.
    place.reset('', { latitude, longitude, source: 'map' });
  };

  const goTo = (s: SetupStep | 'done', error = '') => {
    setErr(error);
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
    // Adding a listing: back from its first question leaves for where the host came from.
    else if (add && i <= 0) (router.canGoBack() ? router.back() : toDashboard());
    // Route explicitly so Android cannot pop more than one wizard screen on a repeated back event.
    else if (!add && i <= 1) router.replace('/provider/join');
    else goTo(steps[i - 1]);
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      // Never hand the first location step to the native stack: it could jump away unexpectedly.
      if (step !== 'done' && i <= (add ? 0 : 1)) {
        back();
        return true;
      }
      back();
      return true;
    });
    return () => sub.remove();
  });

  /**
   * One picked photo's URL: uploaded straight away when signed in, kept on the phone (a data: URI)
   * until "Put my listing up" when not. A cancelled pick throws an empty message (nothing to show).
   */
  const pickPhoto = async (): Promise<string> => {
    try {
      const file = await pickImage();
      if (usingApi && state.signedIn) return await uploadListingImage(file.dataUrl, file.filename);
      return file.dataUrl;
    } catch (e) {
      if (e instanceof PickCancelled) throw new Error('');
      throw new Error((e as Error)?.message || t('wzUploadFailed'));
    }
  };

  /** "Put my listing up": register on the free start with the website's onboarding body. */
  const submit = async () => {
    if (add) {
      await submitAdded();
      return;
    }
    if (busy || !provider) return;
    // Anything still missing sends the host to the question that asks it (I Agree: the type screen).
    for (const s of steps) {
      const problem = problemAt(s);
      if (!problem) continue;
      if (s === 'type') router.replace('/provider/join');
      else goTo(s, problem);
      return;
    }
    const label = location.trim() || t('wzLocPinned');
    setProvider({ ...provider, businessName: name.trim(), location: label });
    setOnboardingAreas(isDriver ? areas : []);
    setOnboardingLocationCheck(hasPlace ? { mapsUrl: verifiableLink, fix: gps } : null);

    if (!usingApi) {
      // Demo path — no server to register against.
      activatePlan();
      clearSetupDraft();
      setMode('provider');
      goTo('done');
      return;
    }
    if (!state.signedIn) {
      // The answers wait in setupDraft; signing in comes straight back to this review. The sign-in
      // screen fills in the WhatsApp number given here and keeps I Agree ticked (website useHostWizard).
      setLoginPrefill({ phone: isValidPhone(phone) ? phone : undefined, agreed: getSetupAgreed() });
      router.push(`/(onboarding)/login?next=${encodeURIComponent('/provider/setup')}` as never);
      return;
    }

    setBusy(true);
    setErr('');
    try {
      // Photos picked before signing in go up now: the listing's, each dish's and each room's.
      const sentPhotos = (await Promise.all(photos.map(hostedPhoto))).filter(Boolean);
      const sentMenu = await Promise.all(
        menu.map(async (m) => ({
          ...m,
          ...(m.photo && isLocalPhoto(m.photo) ? { photo: await hostedPhoto(m.photo) } : {}),
          ...(m.photo2 && isLocalPhoto(m.photo2) ? { photo2: await hostedPhoto(m.photo2) } : {}),
        }))
      );
      const sentRooms = await Promise.all(
        rooms.map(async (r) => (r.photos?.length ? { ...r, photos: (await Promise.all(r.photos.map(hostedPhoto))).filter(Boolean) } : r))
      );
      setPhotos(sentPhotos);
      setMenu(sentMenu);
      setRooms(sentRooms);

      const offerWords = offerLabels(role, offers, (k) => t(offerKey(k)));
      await registerProvider({
        role,
        businessName: name.trim(),
        location: label,
        upi: '',
        // The server needs a description; the wizard asks none, as on the website.
        description: describeListing(t('wzDescribe', { what: t(TYPE_TITLE[role]), place: label, name: name.trim() }), offerWords),
        contactPhone: phone,
        priceFrom: startingPrice(role, { price, rooms: sentRooms, menu: sentMenu }),
        // The pin picked on the place step, so the listing is on the map from the start.
        latitude: pin?.latitude,
        longitude: pin?.longitude,
        images: sentPhotos.slice(0, 1),
        extras: wizardExtras(
          {
            role,
            name: name.trim(),
            phone,
            price,
            rooms: sentRooms,
            menu: sentMenu,
            photos: sentPhotos,
            offers,
            hostName: state.user.name.trim() || name.trim(),
            deliveryM: role === 'cafe' ? deliveryM : 0,
          },
          {
            offer: (k) => t(offerKey(k)),
            dayRoute: t('wzDayRoute'),
            dayService: t('wzDayService'),
            roomN: (n) => t('wzRoomN', { n }),
          }
        ),
        // No payment at sign-up: the free start, and the pass is offered on the dashboard.
        mode: 'free',
      });
      // The pickup areas and the place check went with the sign-up itself (store registerProvider).
      clearOnboardingAreas();
      clearOnboardingLocationCheck();
      clearOnboardingPhoto();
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

  /**
   * Another listing for a live business (the website's useHostWizard `adding`): POST /listings with
   * the same answers, then that listing's own place check (it never takes another listing's pin).
   * A place check that fails does not undo the listing: the done screen says so once.
   */
  const submitAdded = async () => {
    if (busy || !addRole) return;
    // The questions after the type (the type itself was answered to get here).
    for (const s of steps) {
      if (s === 'type') continue;
      const problem = problemAt(s);
      if (!problem) continue;
      goTo(s, problem);
      return;
    }
    if (!state.signedIn || !usingApi) {
      setLoginPrefill({ phone: isValidPhone(phone) ? phone : undefined, agreed: addAgreed });
      router.push(`/(onboarding)/login?next=${encodeURIComponent('/provider/setup?add=1')}` as never);
      return;
    }
    const label = location.trim() || t('wzLocPinned');
    setBusy(true);
    setErr('');
    try {
      const sentPhotos = (await Promise.all(photos.map(hostedPhoto))).filter(Boolean);
      const sentMenu = await Promise.all(
        menu.map(async (m) => ({
          ...m,
          ...(m.photo && isLocalPhoto(m.photo) ? { photo: await hostedPhoto(m.photo) } : {}),
          ...(m.photo2 && isLocalPhoto(m.photo2) ? { photo2: await hostedPhoto(m.photo2) } : {}),
        }))
      );
      const sentRooms = await Promise.all(
        rooms.map(async (r) => (r.photos?.length ? { ...r, photos: (await Promise.all(r.photos.map(hostedPhoto))).filter(Boolean) } : r))
      );
      setPhotos(sentPhotos);
      setMenu(sentMenu);
      setRooms(sentRooms);
      const offerWords = offerLabels(role, offers, (k) => t(offerKey(k)));
      const added = await addListing({
        title: name.trim(),
        type: role,
        description: describeListing(t('wzDescribe', { what: t(TYPE_TITLE[role]), place: label, name: name.trim() }), offerWords),
        location: label,
        latitude: pin?.latitude,
        longitude: pin?.longitude,
        price: startingPrice(role, { price, rooms: sentRooms, menu: sentMenu }),
        image: sentPhotos[0] || '',
        extras: {
          ...wizardExtras(
            { role, name: name.trim(), phone, price, rooms: sentRooms, menu: sentMenu, photos: sentPhotos, offers, hostName: state.user.name.trim() || name.trim(), deliveryM: role === 'cafe' ? deliveryM : 0 },
            { offer: (k) => t(offerKey(k)), dayRoute: t('wzDayRoute'), dayService: t('wzDayService'), roomN: (n) => t('wzRoomN', { n }) }
          ),
          // A driver's pickup areas go with the listing itself here (no store sign-up to carry them).
          ...(isDriver && areas.length ? { areas } : {}),
        },
      });
      const check = locationCheckFor(role, verifiableLink, gps);
      if (check && added?.id) {
        await verifyAddedListingLocation(added.id, check).catch((e: Error) => setLocationNote(e?.message || ''));
      }
      clearSetupDraft(true);
      void syncProvider().catch(() => {});
      setMode('provider');
      goTo('done');
    } catch (e) {
      const detail = (e as Error).message || '';
      setErr(detail);
      setFixAt(/^(Business name|Name|Title)\b/.test(detail) ? 'name' : /^Location\b/.test(detail) ? 'place' : null);
    } finally {
      setBusy(false);
    }
  };

  // Reached without choosing a business type first (a restored or deep-linked screen): there is
  // no draft to save into, so send them back to pick one.
  if (!state.hydrated) return null;
  if (!add && !provider && step !== 'done' && !orphan) return <Redirect href="/provider/join" />;

  const nextLabel = toReview ? t('wzBackReview') : t('wzNext');
  const cta = (
    <>
      <NextButton label={nextLabel} onPress={next} testID="wz-next" />
      <HelpWhatsApp type={role} name={state.user.name} phone={state.user.phone} />
    </>
  );
  // Every step's frame draws the back button in its top row, beside the step lines and "n/total".
  const frame = { total: steps.length, at: i, error: err, back };
  const fix = fixAt
    ? { label: fixAt === 'place' ? t('wzFixPlace') : t('wzFixName'), onPress: () => goTo(fixAt) }
    : null;

  const nameLabel = role === 'homestay' ? t('wzNmStay') : role === 'cafe' ? t('wzNmCafe') : role === 'shop' ? t('wzNmShop') : t('wzName');
  const phoneBad = phone.length === 10 && !isValidPhone(phone);

  let body: React.ReactNode = null;
  if (step === 'type') {
    // Adding a listing: what it is, and I Agree, as the website's TypeStep.
    body = (
      <WizardFrame
        {...frame}
        title={t('wzWhat')}
        testID="wz-step-type"
        // One sentence for every type: switching the type must not move the tiles.
        sub={<AgText variant="small" testID="wz-free-band">{t('wzFreeAll', { count: grace_bookings })}</AgText>}
        cta={cta}
      >
        <TypeTiles role={addRole} onPick={pickType} />
        <ConsentCheck
          checked={addAgreed}
          onChange={(on) => {
            setAddAgreed(on);
            if (on) setErr('');
          }}
        />
      </WizardFrame>
    );
  } else if (step === 'place') {
    body = (
      <WizardFrame {...frame} title={t(role === 'homestay' ? 'wzWhereStay' : role === 'cafe' ? 'wzWhereCafe' : role === 'shop' ? 'wzWhereShop' : role === 'driver' ? 'wzWhereDriver' : role === 'guide' ? 'wzWhereGuide' : 'wzWhere')} cta={cta} testID="wz-step-place">
        {/* Each business its own picture with a blinking pin: the homestay on its winding path; a
            shopfront, a taxi or a trail for the others, their sign showing the place once chosen. */}
        {role === 'homestay' ? <WhereArt /> : <NameArt scene={sceneFor(role)} pin name={location} placeholder={t(role === 'driver' ? 'wzStartPoint' : 'wzSignHere')} />}
        {/* 1. Find it: search and My location side by side, matches right under the search. */}
        <View style={{ gap: 8 }}>
          {role === 'driver' ? <AgText variant="label">{t('wzStartPoint')}</AgText> : null}
          {/* Search your location on the left, the My location button (icon and words) on the right. */}
          <View style={styles.locRow}>
            <View style={[styles.search, { flex: 1, minWidth: 0 }, { borderColor: c.hairline, backgroundColor: c.surface }]}>
              <Icon name="search" size={16} color={c.r} />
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
            <Press accessibilityRole="button" accessibilityLabel={t('wzMyLoc')} accessibilityState={{ disabled: place.locating, busy: place.locating }}
              onPress={() => void place.useMine()} disabled={place.locating}
              style={[styles.myLoc, narrow && styles.myLocRound, { borderColor: c.rInk }]} testID="location-here">
              {place.locating ? <ActivityIndicator size="small" color={c.r} /> : <Icon name="locate" size={18} color={c.rInk} />}
              {/* Under 380 wide the words go, so the search keeps room for its text. */}
              {narrow ? null : <AgText variant="buttonSmall" color={c.rInk} numberOfLines={1}>{t('wzMyLoc')}</AgText>}
            </Press>
          </View>
          {place.locating ? <AgText variant="small">{t('wzLocating')}</AgText> : null}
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
        </View>
        {/* 2. Or the Google Maps link: it sets the pin, and confirms the place when it carries one. */}
        {hasPlace ? (
          <>
            <View style={{ gap: 6 }}>
              <AgText variant="label">{t('wzOrLink')}</AgText>
              <TextField
                value={mapsUrl}
                onChangeText={setMapsUrl}
                placeholder="https://maps.app.goo.gl/..."
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel={t('wzLinkLabel')}
                hint={
                  linkState === 'reading'
                    ? t('lvWzLinkReading')
                    : linkState === 'ok'
                      ? t('lvWzLinkOk')
                      : linkState === 'near'
                        ? t('lvWzLinkNear')
                        : undefined
                }
                error={
                  linkState === 'notfound'
                    ? t('lvWzLinkNotFound')
                    : linkState === 'outside'
                      ? t('wzLocOutside')
                      : linkState === 'bad'
                        ? t('lvWzLinkBad')
                        : undefined
                }
                style={{ borderColor: linkState === 'bad' || linkState === 'notfound' || linkState === 'outside' ? c.fail : c.blush2 }}
                testID="wz-maps-link"
              />
            </View>
          </>
        ) : null}
        {/* 3. Check it: the picked place and its pin. */}
        {pin ? (
          <View style={{ gap: 8 }} testID="wz-place-picked">
            <AgText variant="body" color={c.inkStrong} accessibilityLiveRegion="polite" testID="wz-place-where">
              {location.trim() || t('hxLocNaming')}
            </AgText>
            <PinMap
              latitude={pin.latitude}
              longitude={pin.longitude}
              accuracy={pin.source === 'gps' ? pin.accuracy : undefined}
              label={location || t('wzPlaceName')}
              verified={pin.verified === true}
              onMove={movePin}
            />
            <View style={styles.meta}>
              {pin.source === 'gps' && typeof pin.accuracy === 'number' ? (
                <AgText variant="small" color={pin.accuracy > 100 ? c.inkStrong : undefined}>
                  {pin.accuracy > 100 ? t('wzLocWeak', { m: Math.round(pin.accuracy) }) : t('wzLocAcc', { m: Math.round(pin.accuracy) })}
                </AgText>
              ) : (
                <AgText variant="small">{t('hxLocDrag')}</AgText>
              )}
              <AgText variant="small" testID="wz-place-ll" style={{ fontVariant: ['tabular-nums'] }}>
                {pin.latitude.toFixed(5)}, {pin.longitude.toFixed(5)}
              </AgText>
            </View>
          </View>
        ) : null}
        {/* A driver: the places they cover, as pills to tap (saved as their pickup areas). */}
        {role === 'driver' ? (
          <View style={{ gap: 8 }} testID="wz-cover">
            <AgText variant="label">{t('wzCoverTitle')}</AgText>
            <AgText variant="small">{t(pin ? 'wzAreasNear' : 'wzAreasHint')}</AgText>
            <View style={styles.chips}>
              {coverShown.map((p) => {
                const on = areas.some((a) => a.name === p.name);
                return (
                  <WizChip key={p.name} icon={on ? 'check' : 'plus'} on={on} label={p.name}
                    onPress={() => setAreas((prev) => (on ? prev.filter((a) => a.name !== p.name) : [...prev, p].slice(0, MAX_AREAS)))}
                    testID={`wz-cover-${p.name}`} />
                );
              })}
              {/* Anywhere else: opens a search for any town, village or station. */}
              {addingCover ? null : (
                <Press accessibilityRole="button" onPress={() => setAddingCover(true)} style={[styles.addPlace, { borderColor: c.r }]} testID="wz-cover-add">
                  <Icon name="plus" size={16} color={c.r} />
                  <AgText variant="buttonSmall" color={c.inkStrong}>{t('wzAreasAdd')}</AgText>
                </Press>
              )}
            </View>
            {coverRest > 0 || moreCover ? (
              <Press accessibilityRole="button" onPress={() => setMoreCover((m) => !m)} style={styles.moreLink} testID="wz-cover-more">
                <AgText variant="buttonSmall" color={c.r}>{moreCover ? t('wzAreasLess') : t('wzAreasMore', { n: coverRest })}</AgText>
              </Press>
            ) : null}
            {addingCover ? (
              <AreasPicker areas={areas} onChange={setAreas} base={pin ? { lat: pin.latitude, lng: pin.longitude } : null} showChosen={false} testID="wz-cover-search" />
            ) : null}
          </View>
        ) : null}
      </WizardFrame>
    );
  } else if (step === 'name') {
    body = (
      <WizardFrame {...frame} title={t('wzWho')} fix={fix} cta={cta} testID="wz-step-name">
        {/* The homestay with its signboard: the sign shows the name as it is typed. */}
        <NameArt scene={sceneFor(role)} name={name} placeholder={t(role === 'homestay' ? 'wzSignStay' : role === 'cafe' ? 'wzSignCafe' : role === 'shop' ? 'wzSignShop' : 'wzSignYou')} />
        <TextField label={nameLabel} value={name} onChangeText={setName} autoComplete="off" maxLength={NAME_MAX} testID="wz-name" />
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
      <WizardFrame {...frame} title={t(role === 'driver' ? 'wzOffersDriver' : 'wzOffers')} cta={cta} testID="wz-step-extras">
        {/* A driver chooses the car type from a dropdown; the others tap what they offer. */}
        {role === 'driver' ? <CarTypePicker offers={offers} onChange={setOffers} /> : <OffersPicker role={role} offers={offers} onChange={setOffers} />}
        <PhotosGrid role={role} photos={photos} onChange={setPhotos} pickPhoto={pickPhoto} />
      </WizardFrame>
    );
  } else if (step === 'price' && role === 'homestay') {
    body = (
      <WizardFrame {...frame} title={t('wzPrHow')} sub={t('wzRoomsSub')} cta={cta} testID="wz-step-price">
        <RoomsEditor rooms={rooms} onChange={setRooms} pickPhoto={pickPhoto} />
      </WizardFrame>
    );
  } else if (step === 'price') {
    const n = Number(price) || 0;
    const bump = (by: number) => setPrice(String(Math.min(MAX_PRICE, Math.max(0, n + by))));
    const presets = PRESETS[role as HostType] ?? [];
    body = (
      <WizardFrame {...frame} title={t('wzPrDay')} cta={cta} testID="wz-step-price">
        <Box style={{ gap: 8 }}>
          <View style={styles.stepper}>
            <Press accessibilityRole="button" accessibilityLabel={t('wzMinus')} onPress={() => bump(-100)} hitSlop={4} style={[styles.round, { backgroundColor: c.rTint }]}>
              <AgText variant="section" color={c.r}>−</AgText>
            </Press>
            <View style={styles.priceEdit}>
              <AgText style={[styles.priceText, { color: c.r }]}>₹</AgText>
              <TextInput
                value={price}
                onChangeText={(v) => setPrice(capPrice(v))}
                keyboardType="number-pad"
                accessibilityLabel={t('wzPrice')}
                style={[styles.priceText, styles.priceInput, { color: c.r, borderBottomColor: c.blush2 }]}
                testID="onboard-price"
              />
            </View>
            <Press accessibilityRole="button" accessibilityLabel={t('wzPlus')} onPress={() => bump(100)} hitSlop={4} style={[styles.round, { backgroundColor: c.rTint }]}>
              <AgText variant="section" color={c.r}>+</AgText>
            </Press>
          </View>
          <AgText variant="small" style={{ textAlign: 'center' }}>{t('wzPrEditS')}</AgText>
        </Box>
        <View style={styles.chips}>
          {presets.map((v) => (
            <Chip key={v} label={`₹${v.toLocaleString('en-IN')}`} on={n === v} onPress={() => setPrice(String(v))} testID={`wz-price-${v}`} />
          ))}
        </View>
      </WizardFrame>
    );
  } else if (step === 'menu') {
    const shop = role === 'shop';
    body = (
      <WizardFrame {...frame} title={shop ? t('wzShH') : t('wzMnH')} sub={shop ? t('wzShS') : t('wzMnS')} cta={cta} testID="wz-step-menu">
        <MenuEditor shop={shop} menu={menu} onChange={setMenu} pickPhoto={pickPhoto} onError={setErr} />
        {shop ? null : <DeliveryPicker value={deliveryM} onChange={setDeliveryM} />}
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
    // A cafe shows a meal for two from its whole menu, as its card will.
    const forTwo = role === 'cafe' ? costForTwo(menu) : 0;
    const from = forTwo || startingPrice(role, { price, rooms, menu });
    // A homestay priced room by room shows its cheapest room, for the room.
    const unit = forTwo ? t('wzForTwo') : role === 'homestay' ? t('wzRoomNight') : isPerson ? t('wzDay') : '';
    const cover = photos[0];
    const offerWords = offerLabels(role, offers, (k) => t(offerKey(k)));
    const roomsUp = role === 'homestay' ? listedRooms(rooms, (n) => t('wzRoomN', { n })) : [];
    const items = isFood ? listedItems(role, menu) : [];
    const editChips: [SetupStep, string][] = [
      ['name', t('wzEditName')],
      ['place', t('wzEditPlace')],
      ['extras', t('wzEditPhotos')],
      ...(isPerson ? ([['price', t('wzEditPrice')]] as [SetupStep, string][]) : []),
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
              {cover ? (
                <>
                  <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} resizeMode="cover" />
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
                  ₹{from.toLocaleString('en-IN')} {unit ? <AgText variant="small">{unit}</AgText> : null}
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
          {offerWords.length ? (
            <ReviewPart title={t('wzRvOffers')} onEdit={() => edit('extras')} testID="offers">
              <View style={styles.facts}>
                {offerWords.map((l) => (
                  <Fact key={l} icon="check">{l}</Fact>
                ))}
              </View>
            </ReviewPart>
          ) : null}
          {roomsUp.length ? (
            <ReviewPart title={t('wzRvRooms')} onEdit={() => edit('price')} testID="rooms">
              <ReviewRooms rooms={roomsUp} />
            </ReviewPart>
          ) : null}
          {items.length ? (
            <ReviewPart title={role === 'shop' ? t('wzShH') : t('wzMnH')} onEdit={() => edit('menu')} testID="menu">
              <ReviewItems items={items} />
            </ReviewPart>
          ) : null}
          {isDriver && areas.length > 0 ? (
            <ReviewPart title={t('wzRvAreas')} onEdit={() => edit('areas')} testID="areas">
              <View style={styles.facts} testID="wz-review-areas">
                {areas.map((a) => (
                  <Fact key={a.name} icon="pin">{a.name}</Fact>
                ))}
              </View>
            </ReviewPart>
          ) : null}
          <ReviewPart title={t('wzRvPhone')} onEdit={() => edit('name')} testID="phone">
            <AgText variant="body" color={c.inkMuted}>+91 {phone}</AgText>
          </ReviewPart>
        </View>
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
              // The wizard again, for another listing of this business (the website's /provider/onboard?add=1).
              setMode('provider');
              router.replace(`/provider/setup?add=1&n=${Date.now()}` as never);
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
      {/* The steps carry their own back row (WizardFrame); only the done screen needs this one. */}
      {step === 'done' ? <ScreenHeader onBack={back} /> : null}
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
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  myLoc: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 52, paddingHorizontal: 20, borderRadius: 26, borderWidth: 1.5 },
  myLocRound: { width: 52, paddingHorizontal: 0, justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 52, paddingHorizontal: 12, borderRadius: 26, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, fontFamily: 'NotoSans_400Regular', fontSize: 14, padding: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moreLink: { alignSelf: 'flex-start', paddingVertical: 6 },
  addPlace: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, rowGap: 4 },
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
  done: { alignItems: 'center', gap: 12, paddingVertical: 28, paddingHorizontal: 12 },
  big: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  doneBtn: { width: 260, maxWidth: '100%', alignSelf: 'center', paddingRight: 6 },
});
