import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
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
import { listingMissing } from '@/lib/setupForm';
import { PaymentCancelled } from '@/payments/razorpay';
import { CAFE_AMENITIES, HOMESTAY_AMENITIES } from '@/provider/amenityPresets';
import { AreasPicker, areasFrom, type Area } from '@/provider/AreasPicker';
import { FormField } from '@/provider/form/FormField';
import { LocationVerify } from '@/provider/form/LocationVerify';
import { PhotoField } from '@/provider/form/PhotoField';
import { PlaceField, usePlacePicker } from '@/provider/form/PlaceField';
import { roleCopy } from '@/provider/form/roleCopy';
import { saveListingProfile } from '@/provider/listingApi';
import { hasPlaceToVerify, type ListingLocation, type LocationStamp } from '@/provider/listingLocation';
import { OwnersCard } from '@/provider/OwnersCard';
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
import { useAg, useAgStyles, type Ag } from '@/ag';

/**
 * P9 · LISTING EDITOR — create or edit one listing.
 *
 * The form is the one host setup uses (same fields, order, location picker and photo tile), so a
 * host's fifth listing is made exactly like their first. A new listing is only offered once the
 * host can publish it; before that the screen shows the single step that is missing instead of a
 * form the server would refuse.
 *
 * Editing, it is also the listing's own page, as the website's /provider/listings/:id
 * (pages/ProviderListingEdit.tsx, decision 2026-11-26): everything about this one listing, for its
 * own type — its Taking bookings switch, its membership, its offers (rooms and food, menu, goods,
 * services, seats and routes), its photos, a car's numbers, a guide's kinds and seasons, a driver's
 * pickup areas, and the business's co-owners. Its title, description, place, price and cover save
 * through the listing update; its own fields through PATCH /providers/me with `listing_id`, which
 * checks them by this listing's kind and puts them on this listing only.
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

/** Matches the server's missingMandatory: 6 car photos; 8 photos for a homestay, cafe or shop. */
const photoGoalFor = (type: string) => (type === 'driver' ? 6 : type === 'homestay' || type === 'cafe' || type === 'shop' ? 8 : 0);

/** Rooms that all say what they sleep decide the guest occupancy (the website's roomsCapacity). */
function roomsCapacity(rooms: Row[]): number {
  const named = rooms.filter((r) => r.name.trim());
  const fit = (r: Row) => Number(r.keep?.occ) || 0;
  if (!named.length || named.some((r) => !fit(r))) return 0;
  return Math.min(100, named.reduce((n, r) => n + fit(r) + (fit(r) ? Number(r.keep?.extra_beds) || 0 : 0), 0));
}

/** The listing's own fields, as its editor holds them. */
type Own = {
  images: string[];
  photoKinds: Record<string, PhotoKind>;
  rooms: Row[];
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
  routes: Row[];
  areas: Area[];
  vehicleNumber: string;
  licenseNumber: string;
};

function ownFrom(type: string, e: Record<string, any>, business: Record<string, any>): Own {
  // A car's numbers and a guide's kinds and seasons: the listing's own, else (a listing of the
  // business's own kind saved before 2026-11-26) the profile's.
  const own = (k: string) => e[k] ?? business[k];
  const list = (v: unknown) => (Array.isArray(v) ? v.map(String).filter(Boolean) : []);
  return {
    images: list(e.images),
    photoKinds: photoKindsFrom(e.photo_kinds, false),
    // A room is one price a night for the whole room.
    rooms: rowsFrom(e.rooms, 'name', 'night').map((r) => ({ ...r, unit: 'night' })),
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
    routes: rowsFrom(e.routes, 'route', 'trip'),
    areas: areasFrom(e.areas),
    vehicleNumber: str(own('vehicle_number')),
    licenseNumber: str(own('license_number')),
  };
}

export default function ListingEditor() {
  const router = useRouter();
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const toast = useToast();
  const { state, syncProvider } = useStore();
  // `section=location` (from Verification's "Verify this place") scrolls to the Location card.
  const { id, section } = useLocalSearchParams<{ id?: string; section?: string }>();
  const editing = typeof id === 'string' && id.length > 0;

  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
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
  const scrollRef = useRef<ScrollView>(null);
  const scrolledToLocation = useRef(false);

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
        setOwnState(ownFrom(String(dto.type), extras, businessExtras));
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

  const missing = listingMissing({ name: title, location: place.location, pin: place.pin, description, price });
  const err = (k: StringKey) => showErrors && (missing as StringKey[]).includes(k);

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
      Object.assign(profile, {
        rooms: rowsOut(o.rooms).map((r) => ({ ...r, unit: 'night' })),
        meals: rowsOut(o.meals),
        amenities: o.amenities,
        // Only labels for photos still in the gallery.
        photo_kinds: Object.fromEntries(Object.entries(o.photoKinds).filter(([url, k]) => k && o.images.includes(url))),
      });
      const fromRooms = roomsCapacity(o.rooms);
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
        routes: rowsOut(o.routes).map(({ name, ...r }) => ({ ...r, route: name })),
        areas: o.areas,
        vehicle_number: o.vehicleNumber.trim(),
        license_number: o.licenseNumber.trim(),
      });
      if (num(o.seats) !== undefined) profile.seats = num(o.seats);
    }
    return profile;
  };

  const save = async () => {
    setError(null);
    if (saving || uploading || gate) return;
    if (missing.length > 0) {
      setShowErrors(true);
      toast.error(`${t('setupMissingPrefix')} ${missing.map((k) => t(k)).join(', ')}`);
      return;
    }
    setSaving(true);
    const pin = place.pin!;
    const body = {
      title: title.trim(),
      description: description.trim(),
      location: place.location.trim(),
      price: Number(price),
      image: image || undefined,
    };
    try {
      if (editing) {
        // Only a pin the host moved is sent: re-sending the saved one is harmless, but a moved
        // pin is what clears the verified badge, so it should only happen when it really moved.
        await updateListing(id as string, pin.source === 'saved' ? body : { ...body, latitude: pin.latitude, longitude: pin.longitude });
        // Then its own fields, after the details: a priced offer sets the listing's "from" price.
        if (own) await saveListingProfile(id as string, ownProfile(own));
        void syncProvider().catch(() => {});
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        toast.success(t('leSaved'));
        if (router.canGoBack()) router.back();
        else router.replace('/provider/listings');
        return;
      }
      await createListing({ ...body, type, latitude: pin.latitude, longitude: pin.longitude });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/provider/listings');
    } catch (e) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(e instanceof ApiError && e.isAuth ? t('listingNeedsActiveProvider') : (e as Error).message);
    } finally {
      setSaving(false);
    }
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
            </>
          ) : null}

          {editing && mine ? (
            <View style={styles.sections}>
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
              {/* This listing's own yearly membership (one per listing). */}
              {mine.plan ? <ListingMembershipCard listing={mine} onPaid={async () => { await reloadMine().catch(() => null); }} /> : null}
            </View>
          ) : null}

          <FormField
            label={t('fieldListingTitle')}
            value={title}
            placeholder={t(copy.name)}
            onChange={setTitle}
            invalid={err('setupMissingName')}
          />
          <PlaceField
            picker={place}
            label={t('fieldLocation')}
            placeholder={t(copy.location)}
            invalid={err('setupMissingLocation') || err('setupMissingPin')}
          />
          <FormField
            label={t(copy.descriptionLabel)}
            value={description}
            placeholder={t(copy.description)}
            onChange={setDescription}
            multiline
            invalid={err('setupMissingDescription')}
          />
          <FormField
            label={t(copy.priceLabel)}
            value={price}
            onChange={(v) => setPrice(v.replace(/[^0-9]/g, ''))}
            keyboard="numeric"
            invalid={err('setupMissingPrice')}
          />

          <PhotoField
            label={t(copy.photoLabel)}
            uri={image}
            busy={uploading}
            error={photoError}
            note={t('listingPhotoNote')}
            onPress={() => void onPickPhoto()}
          />

          {/* Where this place is, verified on its own (link, phone, or both). Homestays, cafes and
              shops have a place; drivers and guides go out to travellers. */}
          {editing && hasPlaceToVerify(type) ? (
            <View
              style={styles.sections}
              onLayout={(e) => {
                if (section !== 'location' || scrolledToLocation.current) return;
                scrolledToLocation.current = true;
                const y = e.nativeEvent.layout.y;
                setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }), 50);
              }}
            >
              <FormCard title={t('lvTitle')} note={stamp?.verified_at ? t('lvDone') : t('lvTodo')} testID="listing-location-card">
                <LocationVerify listingId={id as string} stamp={stamp} onVerified={onPlaceVerified} />
              </FormCard>
            </View>
          ) : null}

          {editing && own ? (
            <View style={styles.sections}>
              {type === 'homestay' ? (
                <FormCard title={t('hpRoomsFood')} note={t('hpRoomsFoodNote')} testID="listing-homestay">
                  <Label text={t('profileRooms')} />
                  <RowsEditor rows={own.rooms} onChange={(rooms) => setOwn({ rooms })} units={['night']} placeholder={t('hpRoomPh')} addLabel={t('hpAddRoom')} testID="profile-rooms" />
                  <Label text={t('profileMeals')} />
                  <RowsEditor rows={own.meals} onChange={(meals) => setOwn({ meals })} units={['meal', 'day', 'head']} placeholder={t('hpMealPh')} addLabel={t('hpAddMeal')} testID="profile-meals" />
                  {roomsCapacity(own.rooms) > 0 ? (
                    <Field label={t('hpCapacity')} hint={t('leCapacityFromRooms')} value={String(roomsCapacity(own.rooms))} onChange={() => {}} editable={false} testID="profile-capacity-rooms" />
                  ) : (
                    <Field label={t('hpCapacity')} value={own.capacity} onChange={(capacity) => setOwn({ capacity })} keyboard="number-pad" testID="profile-capacity" />
                  )}
                  <Label text={t('hpAmenities')} />
                  <AmenityPicker presets={HOMESTAY_AMENITIES} selected={own.amenities} onChange={(amenities) => setOwn({ amenities })} />
                </FormCard>
              ) : null}

              {type === 'cafe' ? (
                <FormCard title={t('hpMenu')} note={t('hpMenuNote')} testID="listing-cafe">
                  <RowsEditor rows={own.menu} onChange={(menu) => setOwn({ menu })} units={MENU_UNITS} placeholder={t('hpMenuPh')} addLabel={t('hpAddMenu')} testID="profile-menu" />
                  <Field label={t('hpCapacityCafe')} value={own.capacity} onChange={(capacity) => setOwn({ capacity })} keyboard="number-pad" testID="profile-capacity" />
                  <Field label={t('leOpeningHours')} value={own.openingHours} onChange={(openingHours) => setOwn({ openingHours: openingHours.slice(0, 120) })} placeholder={t('leOpeningHoursPh')} testID="profile-opening-hours" />
                  <Label text={t('hpAmenities')} />
                  <AmenityPicker presets={CAFE_AMENITIES} selected={own.amenities} onChange={(amenities) => setOwn({ amenities })} />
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
                  <Field label={t('hpCapacityShop')} value={own.capacity} onChange={(capacity) => setOwn({ capacity })} keyboard="number-pad" testID="profile-capacity" />
                  <Field label={t('leOpeningHours')} value={own.openingHours} onChange={(openingHours) => setOwn({ openingHours: openingHours.slice(0, 120) })} placeholder={t('leOpeningHoursPh')} testID="profile-opening-hours" />
                </FormCard>
              ) : null}

              {type === 'guide' ? (
                <FormCard title={t('hpGuiding')} testID="listing-guide">
                  <Label text={`${t('hpServices')} *`} />
                  <RowsEditor rows={own.services} onChange={(services) => setOwn({ services })} units={['day', 'trip', 'hour', 'person']} placeholder={t('hpServicePh')} addLabel={t('hpAddService')} testID="profile-services" />
                  <Label text={t('hpGuideType')} />
                  <Chips options={GUIDE_TYPES} selected={own.guideTypes} onChange={(guideTypes) => setOwn({ guideTypes })} label={(o) => t(guideTypeKey(o) as StringKey)} />
                  <Label text={t('hpSeasons')} />
                  <Chips options={SEASONS} selected={own.seasons} onChange={(seasons) => setOwn({ seasons })} label={(o) => t(seasonKey(o) as StringKey)} />
                </FormCard>
              ) : null}

              {type === 'driver' ? (
                <>
                  <FormCard title={t('hpVehicle')} testID="listing-vehicle">
                    <Field label={t('hpVehicleNumber')} value={own.vehicleNumber} onChange={(vehicleNumber) => setOwn({ vehicleNumber: vehicleNumber.toUpperCase() })} placeholder="WB 74 A 1234" testID="listing-vehicle-number" />
                    <Field label={t('hpLicenseNumber')} value={own.licenseNumber} onChange={(licenseNumber) => setOwn({ licenseNumber })} testID="listing-license-number" />
                    <Field label={t('hpSeats')} value={own.seats} onChange={(seats) => setOwn({ seats: seats.replace(/[^0-9]/g, '') })} keyboard="number-pad" testID="profile-seats" />
                    <Txt size={12} lineHeight={17} color={c.ink7}>
                      {t('hpVehicleDocsNote')}
                    </Txt>
                    <View style={{ alignSelf: 'flex-start' }}>
                      <SmallButton label={t('leOpenVerification')} onPress={() => router.push('/provider/kyc')} testID="listing-licence-upload" />
                    </View>
                    <Label text={t('hpRoutes')} />
                    <RowsEditor rows={own.routes} onChange={(routes) => setOwn({ routes })} units={['trip', 'day']} placeholder={t('hpRoutePh')} addLabel={t('hpAddRoute')} testID="profile-routes" />
                  </FormCard>
                  <FormCard title={t('areasTitle')} note={t('areasSub', { place: place.location || title })} testID="listing-areas">
                    <AreasPicker
                      areas={own.areas}
                      onChange={(areas) => setOwn({ areas })}
                      base={place.pin ? { lat: place.pin.latitude, lng: place.pin.longitude } : null}
                      testID="profile-areas"
                    />
                  </FormCard>
                </>
              ) : null}

              <FormCard title={t('hpPhotos')} note={photoGoal ? t(photosNote, { count: photoGoal }) : t('hpPhotosOther')} testID="listing-photos">
                <PhotoGallery
                  images={own.images}
                  onChange={(images) => setOwn({ images })}
                  goal={photoGoal}
                  onError={(m) => toast.error(m)}
                  {...(type === 'homestay' ? { kinds: own.photoKinds, onKinds: (photoKinds: Record<string, PhotoKind>) => setOwn({ photoKinds }) } : {})}
                />
              </FormCard>

              {/* Co-owners run the whole business, so they are the same on every listing's page. */}
              <View style={{ gap: 6 }}>
                <Txt size={12} lineHeight={17} color={c.ink7}>
                  {t('leOwnersNote')}
                </Txt>
                <OwnersCard
                  onLeft={() => {
                    void syncProvider().catch(() => {});
                    router.replace('/' as never);
                  }}
                />
              </View>
            </View>
          ) : null}

          {error ? (
            <Txt size={12.5} lineHeight={18} color={c.fail} style={{ marginTop: 12 }}>
              {error}
            </Txt>
          ) : null}

          <View style={{ marginTop: 20 }}>
            <PrimaryButton
              label={saving ? t('savingListing') : editing ? t('saveListing') : t('publishListing')}
              onPress={() => void save()}
              disabled={saving || uploading || switching}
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
