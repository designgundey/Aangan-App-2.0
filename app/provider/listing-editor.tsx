import type { ScrollViewInstance } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';

import { ApiError, isApiEnabled } from '@/api/client';
import {
  createListing,
  getListing,
  myProvider,
  providerBookings,
  updateListing,
  uploadListingImage,
} from '@/api/endpoints';
import { removeListing } from '@/api/hostListings';
import type { BusinessType, ListingDTO } from '@/api/types';
import {
  Card,
  FilterPill,
  ListingMembershipCard,
  PrimaryButton,
  Screen,
  ScreenHeader,
  Slab,
  Txt,
  useToast,
} from '@/components';
import { guideTypeKey, seasonKey } from '@/components/listingDetail';
import { PickCancelled, pickImage } from '@/media/pick';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { hostGate, type HostGate } from '@/lib/hostGate';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { photoKindsFrom, type PhotoKind } from '@/lib/photoGroups';
import { normalizeRoutes, type RouteFare } from '@/lib/routeFares';
import {
  listingEditMissing,
  listingMissing,
  listingSavePrice,
  roomsCapacity,
  roomsFromSaved,
  roomsNeedSleeps,
  roomsPayload,
  type WizRoom,
} from '@/lib/setupForm';
import { PaymentCancelled } from '@/payments/razorpay';
import { CAFE_AMENITIES, HOMESTAY_AMENITIES } from '@/provider/amenityPresets';
import { AreasPicker, areasFrom, type Area } from '@/provider/AreasPicker';
import { FormField } from '@/provider/form/FormField';
import { LocationVerify } from '@/provider/form/LocationVerify';
import { PhotoField } from '@/provider/form/PhotoField';
import { PlaceField, usePlacePicker } from '@/provider/form/PlaceField';
import { roleCopy } from '@/provider/form/roleCopy';
import { RoomsEditor } from '@/provider/form/WizardSteps';
import { VerifyProgress } from '@/provider/kyc/VerifyProgress';
import { saveListingProfile } from '@/provider/listingApi';
import { hasPlaceToVerify, type ListingLocation, type LocationStamp } from '@/provider/listingLocation';
import { LicenceUpload } from '@/provider/LicenceUpload';
import { OwnersCard } from '@/provider/OwnersCard';
import { RouteFareTable, RouteListEditor } from '@/provider/RouteEditor';
import {
  AmenityPicker,
  Card as FormCard,
  Chips,
  Field,
  GOODS_UNITS,
  GUIDE_TYPES,
  Label,
  MAX_GOODS,
  MENU_UNITS,
  numStr,
  PhotoGallery,
  RowsEditor,
  rowsFrom,
  rowsOut,
  SEASONS,
  SmallButton,
  str,
  ToggleRow,
  type Row,
} from '@/provider/profileFields';
import { useStore } from '@/state/store';
import { formMax } from '@/theme';
import { Button, SelectField, useAg, useAgStyles, type Ag } from '@/ag';

/**
 * P9 · LISTING EDITOR — create or edit one listing.
 *
 * Creating, the form is the one host setup uses (same fields, order, location picker and photo
 * tile). A new listing is only offered once the host can publish it; before that the screen shows
 * the single step that is missing instead of a form the server would refuse.
 *
 * Editing, it is the listing's own page, as the website's /provider/listings/:id
 * (pages/ProviderListingEdit.tsx): a View link, its Taking bookings switch, its membership (when it
 * needs one), what is left for the Verified tick, its details (name, price, place, address,
 * description; a car's model and type; a homestay's tags), its offers (rooms with their sleeps,
 * extra mattress, bed, bath, food, photos and Full switch; food, menu, goods, services, seats and
 * routes), amenities, its place check, a car's papers, a guide's kinds and seasons, its photos (the
 * first is the cover), the business's co-owners and Delete. The details save through the listing
 * update; its own fields through PATCH /providers/me with `listing_id`.
 *
 * `section=details|prices|menu|photos|location` (dashboard Menu, the Verified-tick links) opens
 * the screen scrolled to that part, as the website's #hash.
 *
 * `type` is only offered on create. The backend refuses to re-type an existing listing, so that a
 * provider cannot convert one of their own into an (admin-only) tourist spot after the fact.
 */
const TYPES: { id: BusinessType; labelKey: 'roleHomestay' | 'roleDriver' | 'roleCafe' | 'roleShop' }[] = [
  { id: 'homestay', labelKey: 'roleHomestay' },
  { id: 'driver', labelKey: 'roleDriver' },
  { id: 'cafe', labelKey: 'roleCafe' },
  { id: 'shop', labelKey: 'roleShop' },
];

/** The website's listing options (constants/listingOptions.ts): stored as English, as there. */
const HOMESTAY_TAGS = ['family friendly', 'couple friendly', 'pet friendly', 'group friendly', 'nature lovers'];
const VEHICLE_TYPES = ['Sedan', 'SUV / Sumo', 'Jeep', 'Tempo Traveller', 'Bike'];
/** Passenger capacity choices for a vehicle: the 1-30 the server accepts. */
const SEAT_OPTIONS = Array.from({ length: 30 }, (_, i) => i + 1);

/** Matches the server's missingMandatory: 6 car photos; 8 photos for a homestay, cafe or shop. */
const photoGoalFor = (type: string) => (type === 'driver' ? 6 : type === 'homestay' || type === 'cafe' || type === 'shop' ? 8 : 0);

/** The parts a link can open (the website's #menu, #prices, #photos, #location, and the checklist's details). */
const PART_OF: Record<string, string> = { menu: 'prices', prices: 'prices', photos: 'photos', location: 'location', details: 'details', vehicle: 'vehicle', guiding: 'guiding' };

/** The listing's own fields, as its editor holds them. */
type Own = {
  images: string[];
  photoKinds: Record<string, PhotoKind>;
  rooms: WizRoom[];
  meals: Row[];
  capacity: string;
  amenities: string[];
  menu: Row[];
  goods: Row[];
  openingHours: string;
  services: Row[];
  guideTypes: string[];
  seasons: string[];
  seats: string;
  routes: RouteFare[];
  areas: Area[];
  vehicleNumber: string;
  licenseNumber: string;
  address: string;
  tags: string[];
  carModel: string;
  vehicleType: string;
};

function ownFrom(type: string, e: Record<string, any>, business: Record<string, any>, dto: { image?: string | null; tags?: string[] | null }): Own {
  // A car's numbers and a guide's kinds and seasons: the listing's own, else (a listing of the
  // business's own kind saved before 2026-11-26) the profile's.
  const own = (k: string) => e[k] ?? business[k];
  const list = (v: unknown) => (Array.isArray(v) ? v.map(String).filter(Boolean) : []);
  const images = list(e.images);
  return {
    // The first photo is the cover. A cover uploaded on its own before 2026-11-26 (not among the
    // photos) goes first, so it stays the cover.
    images: dto.image && !images.includes(dto.image) ? [dto.image, ...images] : images,
    photoKinds: photoKindsFrom(e.photo_kinds, false),
    rooms: roomsFromSaved(e.rooms),
    meals: rowsFrom(e.meals, 'name', 'meal'),
    capacity: numStr(e.capacity),
    amenities: list(e.amenities),
    menu: rowsFrom(e.menu, 'name', 'plate'),
    goods: rowsFrom(e.goods, 'name', 'item'),
    openingHours: str(e.opening_hours),
    services: rowsFrom(e.services, 'name', 'day'),
    guideTypes: list(own('guide_types')),
    seasons: list(own('seasons')),
    seats: numStr(e.seats),
    // Older listings saved routes as bare strings: made rows, as the route editor needs.
    routes: normalizeRoutes(e.routes),
    areas: areasFrom(e.areas),
    vehicleNumber: str(own('vehicle_number')),
    licenseNumber: str(own('license_number')),
    address: str(e.address),
    tags: list(Array.isArray(dto.tags) ? dto.tags : e.tags),
    carModel: str(e.car_model),
    vehicleType: str(e.vehicle_type),
  };
}

/** One room photo, uploaded straight away (the rooms editor wants its URL). A cancelled pick says nothing. */
async function pickRoomPhoto(): Promise<string> {
  try {
    const file = await pickImage({ aspect: [4, 3] });
    return await uploadListingImage(file.dataUrl, file.filename);
  } catch (e) {
    if (e instanceof PickCancelled) throw new Error('');
    throw e;
  }
}

export default function ListingEditor() {
  const router = useRouter();
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const toast = useToast();
  const { state, syncProvider } = useStore();
  const { id, section } = useLocalSearchParams<{ id?: string; section?: string }>();
  const editing = typeof id === 'string' && id.length > 0;

  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [roomsUploading, setRoomsUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<BusinessType>((state.provider?.role as BusinessType) ?? 'homestay');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [image, setImage] = useState('');
  const place = usePlacePicker();

  // Editing: the listing as GET /api/bookings/provider sends it (its membership and full extras),
  // and its own fields.
  const [mine, setMine] = useState<Partial<ListingDTO> | null>(null);
  const [own, setOwnState] = useState<Own | null>(null);
  const [switching, setSwitching] = useState(false);
  const setOwn = (patch: Partial<Own>) => setOwnState((o) => (o ? { ...o, ...patch } : o));
  // This listing's own place check (extras.location_verified), for homestays, cafes and shops.
  const [stamp, setStamp] = useState<LocationStamp | null>(null);
  // Bumped after a save or a place check, so the Verified-tick checklist reads the new state.
  const [checkVersion, setCheckVersion] = useState(0);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Where each part starts in the scroll, so a link (or a checklist "fix") can open it.
  const partY = useRef<Record<string, number>>({});
  const scrolledToSection = useRef(false);

  const copy = roleCopy(type);
  const gate = editing ? null : hostGate(state.provider, { apiEnabled: isApiEnabled() });

  /** Re-reads this listing's membership and extras (after a payment or the Taking switch). */
  const reloadMine = useCallback(async () => {
    if (!editing) return null;
    const inbox = await providerBookings();
    const l = (inbox.listings ?? []).find((x) => x.id === id) ?? null;
    setMine(l);
    return l;
  }, [editing, id]);

  useEffect(() => {
    if (!editing) return;
    let cancelled = false;
    const controller = new AbortController();

    Promise.all([
      getListing(id as string, controller.signal),
      providerBookings(controller.signal).catch(() => null),
      myProvider(controller.signal).catch(() => null),
    ])
      .then(([dto, inbox, business]) => {
        if (cancelled) return;
        setTitle(dto.title);
        setType(dto.type as BusinessType);
        setDescription(dto.description ?? '');
        setPrice(dto.price ? String(dto.price) : '');
        setImage(fixMediaUrl(dto.image) ?? '');
        const label = dto.location ?? '';
        place.reset(
          label,
          typeof dto.latitude === 'number' && typeof dto.longitude === 'number'
            ? {
                latitude: dto.latitude,
                longitude: dto.longitude,
                source: 'saved',
                label,
                verified: Boolean((dto.extras as Record<string, unknown> | undefined)?.location_verified),
              }
            : null
        );
        const l = (inbox?.listings ?? []).find((x) => x.id === dto.id) ?? null;
        setMine(l);
        const extras = ((l?.extras ?? dto.extras) ?? {}) as Record<string, any>;
        const lv = extras.location_verified ?? (dto.extras as Record<string, any> | undefined)?.location_verified;
        setStamp(lv && typeof lv === 'object' ? (lv as LocationStamp) : null);
        const businessExtras = business && business.business_type === dto.type ? ((business.extras ?? {}) as Record<string, any>) : {};
        setOwnState(ownFrom(String(dto.type), extras, businessExtras, { image: dto.image, tags: (l?.tags ?? dto.tags) as string[] | undefined }));
      })
      .catch((err: Error) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
      controller.abort();
    };
    // `place.reset` is stable; the listing loads once per id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, id]);

  // Creating keeps the setup form's rule (a pin and a price); editing the website's (a name, a place and a description).
  const missing = editing
    ? listingEditMissing({ name: title, location: place.location, description })
    : listingMissing({ name: title, location: place.location, pin: place.pin, description, price });
  const err = (k: StringKey) => showErrors && (missing as StringKey[]).includes(k);

  const openPart = (part: string) => {
    const y = partY.current[PART_OF[part] ?? part];
    if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
  };
  /** Records where a part starts; the part the screen was opened on is scrolled to once it is drawn. */
  const anchor = (name: string) => (e: LayoutChangeEvent) => {
    partY.current[name] = e.nativeEvent.layout.y;
    if (!scrolledToSection.current && typeof section === 'string' && PART_OF[section] === name) {
      scrolledToSection.current = true;
      setTimeout(() => openPart(name), 50);
    }
  };

  const onPickPhoto = async () => {
    setPhotoError(null);
    try {
      const file = await pickImage();
      setUploading(true);
      // Uploaded straight away: the listing field wants a URL, and the upload only needs a
      // signed-in host, so it never waits on the save.
      const url = await uploadListingImage(file.dataUrl, file.filename);
      setImage(url);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      if (e instanceof PickCancelled) return;
      setPhotoError((e as Error).message);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setUploading(false);
    }
  };

  /** This listing's place was just verified (by its link, the phone, or both): it is saved already. */
  const onPlaceVerified = (loc: ListingLocation) => {
    const next: LocationStamp = {
      verified_at: loc.verified_at,
      source: loc.source,
      ...(loc.accuracy_m !== undefined ? { accuracy_m: loc.accuracy_m } : {}),
      ...(loc.gps_gap_m !== undefined ? { gps_gap_m: loc.gps_gap_m } : {}),
    };
    setStamp(next);
    place.setPin({ latitude: loc.latitude, longitude: loc.longitude, source: 'saved', label: place.location, verified: true });
    setMine((m) => (m ? { ...m, latitude: loc.latitude, longitude: loc.longitude, extras: { ...((m.extras ?? {}) as Record<string, unknown>), location_verified: next } } : m));
    setCheckVersion((v) => v + 1);
    toast.success(t('lvSaved'));
    void syncProvider().catch(() => {});
  };

  /** This listing's own Taking bookings switch (the one the server checks), saved at once. */
  const setTaking = async (on: boolean) => {
    if (!mine) return;
    setSwitching(true);
    setError(null);
    try {
      const extras = { ...((mine.extras ?? {}) as Record<string, unknown>), available: on };
      await updateListing(id as string, { extras });
      setMine((m) => (m ? { ...m, extras } : m));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSwitching(false);
    }
  };

  /** The listing's own fields, by its type, as the server's listingFieldsOf takes them. */
  const ownProfile = (o: Own): Record<string, unknown> => {
    const num = (v: string) => (v.trim() === '' ? undefined : Number(v));
    const profile: Record<string, unknown> = { images: o.images };
    if (type === 'homestay') {
      const rooms = roomsPayload(o.rooms);
      Object.assign(profile, {
        rooms,
        meals: rowsOut(o.meals),
        amenities: o.amenities,
        // Only labels for photos still in the gallery.
        photo_kinds: Object.fromEntries(Object.entries(o.photoKinds).filter(([url, k]) => k && o.images.includes(url))),
      });
      // Rooms that say what they sleep decide the guest occupancy; otherwise the host's own number.
      const fromRooms = roomsCapacity(rooms);
      if (fromRooms > 0) profile.capacity = fromRooms;
      else if (num(o.capacity) !== undefined) profile.capacity = num(o.capacity);
    } else if (type === 'cafe' || type === 'shop') {
      if (type === 'cafe') Object.assign(profile, { menu: rowsOut(o.menu), amenities: o.amenities });
      else profile.goods = rowsOut(o.goods).slice(0, MAX_GOODS);
      profile.opening_hours = o.openingHours.trim();
      if (num(o.capacity) !== undefined) profile.capacity = num(o.capacity);
    } else if (type === 'guide') {
      Object.assign(profile, { services: rowsOut(o.services), guide_types: o.guideTypes, seasons: o.seasons });
    } else if (type === 'driver') {
      Object.assign(profile, {
        routes: o.routes,
        areas: o.areas,
        vehicle_number: o.vehicleNumber.trim(),
        license_number: o.licenseNumber.trim(),
      });
      if (num(o.seats) !== undefined) profile.seats = num(o.seats);
    }
    return profile;
  };

  /** The prices of this listing's offers, for its "from" price (a driver's: its routes). */
  const offerPrices = (profile: Record<string, unknown>): number[] => {
    const key = type === 'homestay' ? 'rooms' : type === 'driver' ? 'routes' : type === 'cafe' ? 'menu' : type === 'shop' ? 'goods' : 'services';
    const rows = profile[key];
    return Array.isArray(rows) ? rows.map((r) => Number((r as { price?: unknown }).price) || 0) : [];
  };

  const saveEdit = async () => {
    if (!own || !mine) return;
    if (missing.length > 0) {
      setShowErrors(true);
      setError(t('h3DetailsRequired'));
      openPart('details');
      return;
    }
    // Every room says how many people it sleeps: that is the most it takes, unless it has an extra mattress.
    if (type === 'homestay' && roomsNeedSleeps(own.rooms)) {
      setError(t('hxRoomsNeedSleeps'));
      openPart('prices');
      return;
    }
    setSaving(true);
    const profile = ownProfile(own);
    const pin = place.pin;
    const extras = {
      ...((mine.extras ?? {}) as Record<string, unknown>),
      address: own.address.trim(),
      ...(type === 'homestay' ? { tags: own.tags } : {}),
      ...(type === 'driver' ? { car_model: own.carModel.trim(), vehicle_type: own.vehicleType } : {}),
    };
    const body = {
      title: title.trim(),
      description: description.trim(),
      location: place.location.trim(),
      price: listingSavePrice(offerPrices(profile), Number(price) || 0),
      // The first photo is the cover; a listing with no photos keeps the picture it had.
      image: own.images[0] || image || undefined,
      ...(type === 'homestay' ? { tags: own.tags } : {}),
      extras,
      // Only a pin the host moved is sent: a moved pin is what clears the verified badge.
      ...(pin && pin.source !== 'saved' ? { latitude: pin.latitude, longitude: pin.longitude } : {}),
    };
    try {
      await updateListing(id as string, body);
      // Then its own fields, after the details: a priced offer sets the listing's "from" price.
      await saveListingProfile(id as string, profile);
      await reloadMine().catch(() => null);
      void syncProvider().catch(() => {});
      setCheckVersion((v) => v + 1);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success(t('leSaved'));
    } catch (e) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(e instanceof ApiError && e.isAuth ? t('listingNeedsActiveProvider') : (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    setError(null);
    if (saving || uploading || roomsUploading || gate) return;
    if (editing) return saveEdit();
    if (missing.length > 0) {
      setShowErrors(true);
      toast.error(`${t('setupMissingPrefix')} ${missing.map((k) => t(k)).join(', ')}`);
      return;
    }
    setSaving(true);
    const pin = place.pin!;
    try {
      await createListing({
        title: title.trim(),
        description: description.trim(),
        location: place.location.trim(),
        price: Number(price),
        image: image || undefined,
        type,
        latitude: pin.latitude,
        longitude: pin.longitude,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/provider/listings');
    } catch (e) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(e instanceof ApiError && e.isAuth ? t('listingNeedsActiveProvider') : (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  /** Delete, after a confirm. The server refuses while guests have open bookings on it, and says what to close first. */
  const remove = () => {
    Alert.alert(t('hxDeleteConfirm'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('hxDeleteListing'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          setError(null);
          try {
            await removeListing(id as string);
            void syncProvider().catch(() => {});
            router.replace('/provider/profile' as never);
          } catch (e) {
            setError((e as Error).message || t('hxDeleteFailed'));
            setDeleting(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <Screen>
        <ScreenHeader title={t('editListing')} />
        <View style={styles.centre}>
          <ActivityIndicator color={c.r} />
        </View>
      </Screen>
    );
  }

  if (gate) {
    return (
      <Screen>
        <ScreenHeader title={t('addListing')} />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <GateCard gate={gate} />
        </ScrollView>
      </Screen>
    );
  }

  const taking = (mine?.extras as Record<string, unknown> | undefined)?.available !== false;
  const photoGoal = photoGoalFor(type);
  const photosNote = type === 'driver' ? 'hpPhotosDriver' : type === 'cafe' ? 'hpPhotosCafe' : type === 'shop' ? 'hpPhotosShop' : 'hpPhotosHomestay';
  const busy = saving || uploading || roomsUploading || switching || deleting;
  const fromRooms = own ? roomsCapacity(roomsPayload(own.rooms)) : 0;

  return (
    <Screen>
      <ScreenHeader title={editing ? t('editListing') : t('addListing')} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {!editing ? (
            <>
              <Slab style={{ marginTop: 8 }}>{t('listingType')}</Slab>
              <View style={styles.types}>
                {TYPES.map((option) => (
                  <FilterPill
                    key={option.id}
                    label={t(option.labelKey).split(' /')[0]}
                    active={type === option.id}
                    onPress={() => setType(option.id)}
                  />
                ))}
              </View>
              <FormField label={t('fieldListingTitle')} value={title} placeholder={t(copy.name)} onChange={setTitle} invalid={err('setupMissingName')} />
              <PlaceField picker={place} label={t('fieldLocation')} placeholder={t(copy.location)} invalid={err('setupMissingLocation') || err('setupMissingPin')} />
              <FormField label={t(copy.descriptionLabel)} value={description} placeholder={t(copy.description)} onChange={setDescription} multiline invalid={err('setupMissingDescription')} />
              <FormField label={t(copy.priceLabel)} value={price} onChange={(v) => setPrice(v.replace(/[^0-9]/g, ''))} keyboard="numeric" invalid={err('setupMissingPrice')} />
              <PhotoField label={t(copy.photoLabel)} uri={image} busy={uploading} error={photoError} note={t('listingPhotoNote')} onPress={() => void onPickPhoto()} />
            </>
          ) : null}

          {editing && mine ? (
            <View style={styles.sections}>
              {/* The public listing, as travellers see it. */}
              <Button size="sm" icon="arrowne" label={t('h3View')} onPress={() => router.push(`/listing/${id}` as never)} style={{ alignSelf: 'flex-start' }} testID="listing-view" />
              {/* This listing's own Taking bookings switch, saved at once. */}
              <FormCard testID="listing-taking">
                <ToggleRow
                  label={t('leTaking')}
                  note={taking ? t('leTakingOn') : t('leTakingOff')}
                  value={taking}
                  onChange={(v) => void setTaking(v)}
                  disabled={switching || saving}
                  testID="listing-taking-switch"
                />
              </FormCard>
              {/* This listing's own yearly membership (one per listing), when it needs one. */}
              {mine.plan?.needed ? <ListingMembershipCard listing={mine} onPaid={async () => { await syncProvider().catch(() => {}); await reloadMine().catch(() => null); }} /> : null}
              {/* What is left for the Verified tick; each "fix" link opens that part of this screen. */}
              <VerifyProgress listingId={id as string} version={checkVersion} openPart={openPart} />
            </View>
          ) : null}

          {editing && own ? (
            <>
              <View style={styles.part} onLayout={anchor('details')}>
                <FormCard testID="listing-details">
                  <FormField label={t('fieldListingTitle')} value={title} placeholder={t(copy.name)} onChange={setTitle} invalid={err('setupMissingName')} />
                  {/* A driver's price follows their cheapest route; others type one, which their cheapest priced offer replaces. */}
                  {type !== 'driver' ? (
                    <FormField label={t(copy.priceLabel)} value={price} onChange={(v) => setPrice(v.replace(/[^0-9]/g, ''))} keyboard="numeric" />
                  ) : null}
                  <PlaceField picker={place} label={t('fieldLocation')} placeholder={t(copy.location)} invalid={err('setupMissingLocation')} />
                  <Field label={t('h3Address')} value={own.address} onChange={(address) => setOwn({ address })} placeholder={t('h3AddressPh')} testID="listing-address" />
                  <FormField label={t(copy.descriptionLabel)} value={description} placeholder={t(copy.description)} onChange={setDescription} multiline invalid={err('setupMissingDescription')} />
                  {type === 'driver' ? (
                    <>
                      <Field label={t('h3CarModel')} value={own.carModel} onChange={(carModel) => setOwn({ carModel })} placeholder={t('h3CarModelPh')} testID="listing-car-model" />
                      <Label text={t('h3VehicleType')} />
                      <Chips options={VEHICLE_TYPES} selected={own.vehicleType ? [own.vehicleType] : []} onChange={(v) => setOwn({ vehicleType: v.filter((x) => x !== own.vehicleType)[0] ?? own.vehicleType })} label={(o) => o} />
                    </>
                  ) : null}
                  {type === 'homestay' ? (
                    <>
                      <Label text={t('h3ListingTags')} />
                      <Chips options={HOMESTAY_TAGS} selected={own.tags} onChange={(tags) => setOwn({ tags })} label={(o) => o} />
                    </>
                  ) : null}
                </FormCard>
              </View>

              <View style={styles.part} onLayout={anchor('prices')}>
                {type === 'homestay' ? (
                  <FormCard title={t('hpRoomsFood')} note={t('hpRoomsFoodNote')} testID="listing-homestay">
                    <Label text={t('profileRooms')} />
                    <RoomsEditor
                      rooms={own.rooms}
                      onChange={(next) => setOwnState((o) => (o ? { ...o, rooms: next(o.rooms) } : o))}
                      pickPhoto={pickRoomPhoto}
                      saved
                      onUploading={setRoomsUploading}
                    />
                    <Label text={t('profileMeals')} />
                    <RowsEditor rows={own.meals} onChange={(meals) => setOwn({ meals })} units={['meal', 'day', 'head']} placeholder={t('hpMealPh')} addLabel={t('hpAddMeal')} testID="profile-meals" />
                    {fromRooms > 0 ? (
                      <Field label={t('hpCapacity')} hint={t('leCapacityFromRooms')} value={String(fromRooms)} onChange={() => {}} editable={false} testID="profile-capacity-rooms" />
                    ) : (
                      <Field label={t('hpCapacity')} value={own.capacity} onChange={(capacity) => setOwn({ capacity })} keyboard="number-pad" testID="profile-capacity" />
                    )}
                  </FormCard>
                ) : null}

                {type === 'cafe' ? (
                  <FormCard title={t('hpMenu')} note={t('hpMenuNote')} testID="listing-cafe">
                    <RowsEditor rows={own.menu} onChange={(menu) => setOwn({ menu })} units={MENU_UNITS} placeholder={t('hpMenuPh')} addLabel={t('hpAddMenu')} testID="profile-menu" />
                    <Field label={t('leOpeningHours')} value={own.openingHours} onChange={(openingHours) => setOwn({ openingHours: openingHours.slice(0, 120) })} placeholder={t('leOpeningHoursPh')} testID="profile-opening-hours" />
                    <Field label={t('hpCapacityCafe')} value={own.capacity} onChange={(capacity) => setOwn({ capacity })} keyboard="number-pad" testID="profile-capacity" />
                  </FormCard>
                ) : null}

                {type === 'shop' ? (
                  <FormCard title={t('hpGoods')} note={t('hpGoodsNote')} testID="listing-shop">
                    <RowsEditor
                      rows={own.goods}
                      onChange={(goods) => setOwn({ goods })}
                      units={GOODS_UNITS}
                      placeholder={t('hpGoodsPh')}
                      addLabel={t('hpAddGoods')}
                      testID="profile-goods"
                      max={MAX_GOODS}
                      fullNote={t('hpGoodsFull')}
                    />
                    <Field label={t('leOpeningHours')} value={own.openingHours} onChange={(openingHours) => setOwn({ openingHours: openingHours.slice(0, 120) })} placeholder={t('leOpeningHoursPh')} testID="profile-opening-hours" />
                    <Field label={t('hpCapacityShop')} value={own.capacity} onChange={(capacity) => setOwn({ capacity })} keyboard="number-pad" testID="profile-capacity" />
                  </FormCard>
                ) : null}

                {type === 'guide' ? (
                  <FormCard title={t('hpServices')} testID="listing-guide">
                    <RowsEditor rows={own.services} onChange={(services) => setOwn({ services })} units={['day', 'trip', 'hour', 'person']} placeholder={t('hpServicePh')} addLabel={t('hpAddService')} testID="profile-services" />
                  </FormCard>
                ) : null}

                {type === 'driver' ? (
                  <FormCard title={t('h3RoutesCovered')} note={t('h3RoutesNote')} testID="listing-driver">
                    {/* A pick, not typing: the server takes 1-30 (lib/hostProfile.ts). */}
                    <SelectField
                      label={t('hpSeats')}
                      value={own.seats}
                      placeholder={t('h3SeatsPick')}
                      options={[{ value: '', label: t('h3SeatsPick') }, ...SEAT_OPTIONS.map((n) => ({ value: String(n), label: t(n === 1 ? 'h3SeatsOne' : 'h3SeatsOther', { count: n }) }))]}
                      onChange={(seats) => setOwn({ seats })}
                      testID="profile-seats"
                    />
                    <RouteListEditor routes={own.routes} onChange={(routes) => setOwn({ routes })} emptyNote={t('h3RoutesEmptyList')} />
                    <Label text={t('hpRoutes')} />
                    <RouteFareTable routes={own.routes} onChange={(routes) => setOwn({ routes })} emptyNote={t('h3RoutesEmpty')} />
                    <Label text={t('areasTitle')} />
                    <Txt size={12} lineHeight={17} color={c.ink7}>{t('areasSub', { place: place.location || title })}</Txt>
                    <AreasPicker
                      areas={own.areas}
                      onChange={(areas) => setOwn({ areas })}
                      base={place.pin ? { lat: place.pin.latitude, lng: place.pin.longitude } : null}
                      testID="profile-areas"
                    />
                  </FormCard>
                ) : null}
              </View>

              {type === 'homestay' || type === 'cafe' ? (
                <View style={styles.part}>
                  <FormCard title={t('hpAmenities')} testID="listing-amenities">
                    <AmenityPicker presets={type === 'homestay' ? HOMESTAY_AMENITIES : CAFE_AMENITIES} selected={own.amenities} onChange={(amenities) => setOwn({ amenities })} />
                  </FormCard>
                </View>
              ) : null}

              {/* Where this place is, verified on its own (link, phone, or both). Homestays, cafes and
                  shops have a place; drivers and guides go out to travellers. */}
              {hasPlaceToVerify(type) ? (
                <View style={styles.part} onLayout={anchor('location')}>
                  <FormCard title={t('lvTitle')} note={stamp?.verified_at ? t('lvDone') : t('lvTodo')} testID="listing-location-card">
                    <LocationVerify listingId={id as string} stamp={stamp} onVerified={onPlaceVerified} />
                  </FormCard>
                </View>
              ) : null}

              {/* This car's papers: its number and the licence of whoever drives it. */}
              {type === 'driver' ? (
                <View style={styles.part} onLayout={anchor('vehicle')}>
                  <FormCard title={t('hpVehicle')} testID="listing-vehicle">
                    <Field label={t('hpVehicleNumber')} value={own.vehicleNumber} onChange={(vehicleNumber) => setOwn({ vehicleNumber: vehicleNumber.toUpperCase() })} placeholder="WB 74 A 1234" testID="listing-vehicle-number" />
                    <Field label={t('hpLicenseNumber')} value={own.licenseNumber} onChange={(licenseNumber) => setOwn({ licenseNumber })} testID="listing-license-number" />
                    <LicenceUpload />
                    <Txt size={12} lineHeight={17} color={c.ink7}>{t('hpVehicleDocsNote')}</Txt>
                  </FormCard>
                </View>
              ) : null}

              {/* What this guiding service covers, and when. */}
              {type === 'guide' ? (
                <View style={styles.part} onLayout={anchor('guiding')}>
                  <FormCard title={t('hpGuiding')} testID="listing-guiding">
                    <Label text={t('hpGuideType')} />
                    <Chips options={GUIDE_TYPES} selected={own.guideTypes} onChange={(guideTypes) => setOwn({ guideTypes })} label={(o) => t(guideTypeKey(o) as StringKey)} />
                    <Label text={t('hpSeasons')} />
                    <Chips options={SEASONS} selected={own.seasons} onChange={(seasons) => setOwn({ seasons })} label={(o) => t(seasonKey(o) as StringKey)} />
                  </FormCard>
                </View>
              ) : null}

              <View style={styles.part} onLayout={anchor('photos')}>
                <FormCard title={t('hpPhotos')} note={photoGoal ? t(photosNote, { count: photoGoal }) : t('hpPhotosOther')} testID="listing-photos">
                  <PhotoGallery
                    images={own.images}
                    onChange={(images) => setOwn({ images })}
                    goal={photoGoal}
                    cover
                    onError={(m) => toast.error(m)}
                    {...(type === 'homestay' ? { kinds: own.photoKinds, onKinds: (photoKinds: Record<string, PhotoKind>) => setOwn({ photoKinds }) } : {})}
                  />
                </FormCard>
              </View>

              {/* Co-owners run the whole business, so they are the same on every listing's page. */}
              <View style={styles.part}>
                <OwnersCard
                  onLeft={() => {
                    void syncProvider().catch(() => {});
                    router.replace('/' as never);
                  }}
                />
              </View>

              {/* Removing the listing. The server refuses while guests have open bookings on it. */}
              <View style={styles.part}>
                <Button variant="stop" label={t('hxDeleteListing')} onPress={remove} disabled={busy} style={{ alignSelf: 'flex-start' }} testID="listing-delete" />
              </View>
            </>
          ) : null}

          {error ? (
            <Txt size={12.5} lineHeight={18} color={c.fail} style={{ marginTop: 12 }} testID="listing-msg">
              {error}
            </Txt>
          ) : null}

          <View style={{ marginTop: 20 }}>
            <PrimaryButton
              label={saving ? t('savingListing') : roomsUploading ? t('h3PhotosUploading') : editing ? t('h3Save') : t('publishListing')}
              onPress={() => void save()}
              disabled={busy}
              haptic="success"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const STEPS = ['listingStep1', 'listingStep2', 'listingStep3', 'listingStep4'] as const;

/** The one step a host still has to take, with the button that takes it. */
function GateCard({ gate }: { gate: HostGate }) {
  const router = useRouter();
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { completeProviderRegistration } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pay = async () => {
    setError(null);
    setBusy(true);
    try {
      await completeProviderRegistration();
    } catch (e) {
      if (!(e instanceof PaymentCancelled)) setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copy: Record<HostGate, { title: StringKey; body: StringKey; cta: StringKey; go: () => void }> = {
    join: { title: 'gateJoinTitle', body: 'gateJoinBody', cta: 'gateJoinCta', go: () => router.push('/provider/join') },
    setup: { title: 'gateSetupTitle', body: 'gateSetupBody', cta: 'gateSetupCta', go: () => router.push('/provider/setup') },
    pay: { title: 'gatePayTitle', body: 'listingRegistrationGate', cta: 'listingRegistrationCta', go: () => void pay() },
    renew: { title: 'gateRenewTitle', body: 'listingRenewalGate', cta: 'renewPlan', go: () => router.push('/profile') },
    verify: { title: 'gateVerifyTitle', body: 'listingVerificationGate', cta: 'listingVerificationCta', go: () => router.push('/provider/kyc') },
  };
  const step = copy[gate];
  // Which of the four steps the host is on, for the checklist.
  const current = gate === 'join' || gate === 'setup' ? 0 : gate === 'verify' ? 2 : 1;

  return (
    <Card style={styles.gate}>
      <Txt font="displayBlack" size={20} lineHeight={24}>
        {t(step.title)}
      </Txt>
      <Txt size={13} lineHeight={19} color={c.inkMuted} style={{ marginTop: 8 }}>
        {t(step.body)}
      </Txt>
      <Slab style={{ marginTop: 16 }}>{t('listingStepsTitle')}</Slab>
      <View style={{ marginTop: 8, gap: 8 }}>
        {STEPS.map((key, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <View key={key} style={styles.stepRow}>
              <View style={[styles.stepDot, done && styles.stepDone, now && styles.stepNow]}>
                <Txt font="bodyBold" size={11} color={now ? c.page : done ? c.onR : c.inkFaint}>
                  {done ? '✓' : i + 1}
                </Txt>
              </View>
              <Txt
                font={now ? 'bodyBold' : 'body'}
                size={13}
                color={now ? c.inkStrong : done ? c.inkMuted : c.inkFaint}
                style={done ? { textDecorationLine: 'line-through' } : undefined}
              >
                {t(key)}
              </Txt>
            </View>
          );
        })}
      </View>
      {error ? (
        <Txt size={12.5} lineHeight={18} color={c.fail} style={{ marginTop: 12 }}>
          {error}
        </Txt>
      ) : null}
      <View style={{ marginTop: 16 }}>
        <PrimaryButton label={busy ? t('savingListing') : t(step.cta)} onPress={step.go} disabled={busy} />
      </View>
    </Card>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 40,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  sections: { gap: 16, marginTop: 16 },
  part: { marginTop: 16 },
  gate: { marginTop: 12, padding: 20 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: c.hairline,
  },
  stepDone: { backgroundColor: c.r, borderColor: c.r },
  stepNow: { backgroundColor: c.inkStrong, borderColor: c.inkStrong },
});
