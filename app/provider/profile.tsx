import { useRouter } from 'expo-router';
import { Camera, Eye, MagnifyingGlass, Plus, Trash, VideoCamera, WarningCircle, CheckCircle, X } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import { listListings, myProvider, providerStats, saveBusinessProfile, uploadIntroVideo, uploadListingImage } from '@/api/endpoints';
import type { ListingDTO, ProviderDTO } from '@/api/types';
import { Photo, PrimaryButton, Screen, ScreenHeader, Sheet, Touch, Txt, useToast } from '@/components';
import { guideTypeKey, seasonKey, unitKey } from '@/components/listingDetail';
import { OwnersCard } from '@/provider/OwnersCard';
import { HostMiniSite, type MiniSiteData } from '@/components/HostMiniSite';
import { IntroVideo, isVideoFile } from '@/components/IntroVideo';
import { useNavClearance } from '@/components/useNavClearance';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { pickImage, pickVideo, PickCancelled } from '@/media/pick';
import { useStore } from '@/state/store';
import { colors, formMax, radius, touch } from '@/theme';
import { CAFE_AMENITIES, HOMESTAY_AMENITIES } from '@/provider/amenityPresets';
import { PHOTO_KINDS, photoKindsFrom, type PhotoKind } from '@/lib/photoGroups';

const KIND_LABEL = {
  front: 'photoKindFront',
  outside: 'photoKindOutside',
  room: 'photoKindRoom',
  other: 'photoKindOther',
} as const;

/**
 * The host's business profile — the website's /provider/profile (pages/ProviderProfile.tsx) for
 * the app: everything Studio1947's lists ask of a driver, a homestay, a guide, a cafe and a shop, saved through
 * PATCH /providers/me (`profile`), which checks each field and copies it onto the listing
 * travellers see. What is still needed before approval comes from the server (`profile_missing`),
 * so the screen and the server never disagree.
 */

const GUIDE_TYPES = ['trekking', 'heritage', 'nature', 'birding', 'tea', 'cultural', 'city', 'photography'];
const SEASONS = ['spring', 'summer', 'monsoon', 'autumn', 'winter'];
const SOCIAL = ['instagram', 'facebook', 'youtube', 'website'] as const;
const MENU_UNITS = ['plate', 'item', 'cup', 'head'];
const GOODS_UNITS = ['item', 'piece', 'kg', 'gram', 'litre', 'pack', 'dozen'];
const MAX_GOODS = 10;

type Row = { name: string; price: string; unit: string; photo?: string };

const rowsFrom = (v: unknown, nameKey: string, unit: string): Row[] =>
  (Array.isArray(v) ? v : []).map((r: any) => ({ name: String(r?.[nameKey] ?? r?.name ?? ''), price: r?.price ? String(r.price) : '', unit: r?.unit || unit, ...(r?.photo ? { photo: String(r.photo) } : {}) }));
const rowsOut = (rows: Row[]) =>
  rows.filter((r) => r.name.trim()).map((r) => ({ name: r.name.trim(), price: Number(r.price) || 0, unit: r.unit, ...(r.photo ? { photo: r.photo } : {}) }));
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const numStr = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? String(v) : '');

export default function BusinessProfile() {
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
  const navClear = useNavClearance();
  const { syncProvider } = useStore();

  const [p, setP] = useState<ProviderDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // One state per field, as the website's form keeps them.
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [cover, setCover] = useState('');
  const [avatar, setAvatar] = useState('');
  const [hostName, setHostName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [available, setAvailable] = useState(true);
  const [languages, setLanguages] = useState('');
  const [experience, setExperience] = useState('');
  const [bio, setBio] = useState('');
  const [video, setVideo] = useState('');
  const [social, setSocial] = useState<Record<string, string>>({});
  const [images, setImages] = useState<string[]>([]);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [seats, setSeats] = useState('');
  const [routes, setRoutes] = useState<Row[]>([]);
  const [rooms, setRooms] = useState<Row[]>([]);
  const [meals, setMeals] = useState<Row[]>([]);
  const [capacity, setCapacity] = useState('');
  const [amenities, setAmenities] = useState<string[]>([]);
  // Homestays label each photo (front, outside, room, other); the stay page groups them.
  const [photoKinds, setPhotoKinds] = useState<Record<string, PhotoKind>>({});
  const [labelling, setLabelling] = useState<string | null>(null);
  const [recommended, setRecommended] = useState<string[]>([]);
  const [homeDelivery, setHomeDelivery] = useState(false);
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [guideTypes, setGuideTypes] = useState<string[]>([]);
  const [services, setServices] = useState<Row[]>([]);
  const [seasons, setSeasons] = useState<string[]>([]);
  const [menu, setMenu] = useState<Row[]>([]);
  const [goods, setGoods] = useState<Row[]>([]);
  const [shopKind, setShopKind] = useState('');
  const [drivers, setDrivers] = useState<ListingDTO[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [rating, setRating] = useState<{ avg: number | null; count: number }>({ avg: null, count: 0 });

  const load = (dto: ProviderDTO) => {
    const e = (dto.extras ?? {}) as Record<string, any>;
    setP(dto);
    setBusinessName(dto.business_name ?? '');
    setPhone(dto.contact_phone ?? '');
    setCover(dto.images?.[0] ?? '');
    setAvatar(str(e.host_avatar));
    setHostName(str(e.host_name));
    setWhatsapp(str(e.whatsapp));
    setAvailable(e.available !== false);
    setLanguages((Array.isArray(e.languages) ? e.languages : []).join(', '));
    setExperience(numStr(e.experience_years));
    setBio(str(e.host_bio));
    setVideo(str(e.intro_video));
    setSocial({ ...(e.social ?? {}) });
    setImages(Array.isArray(e.images) ? e.images : []);
    setVehicleNumber(str(e.vehicle_number));
    setLicenseNumber(str(e.license_number));
    setSeats(numStr(e.seats));
    setRoutes(rowsFrom(e.routes, 'route', 'trip'));
    setRooms(rowsFrom(e.rooms, 'name', 'night'));
    setMeals(rowsFrom(e.meals, 'name', 'meal'));
    setCapacity(numStr(e.capacity));
    setAmenities((Array.isArray(e.amenities) ? e.amenities : []).map(String).filter(Boolean));
    setPhotoKinds(photoKindsFrom(e.photo_kinds, false));
    setRecommended(Array.isArray(e.recommended_drivers) ? e.recommended_drivers : []);
    setHomeDelivery(e.home_delivery === true);
    setAge(numStr(e.age));
    setGender(str(e.gender));
    setGuideTypes(Array.isArray(e.guide_types) ? e.guide_types : []);
    setServices(rowsFrom(e.services, 'name', 'day'));
    setSeasons(Array.isArray(e.seasons) ? e.seasons : []);
    setMenu(rowsFrom(e.menu, 'name', 'plate'));
    setGoods(rowsFrom(e.goods, 'name', 'item'));
    setShopKind(str(e.shop_kind));
  };

  useEffect(() => {
    let cancelled = false;
    myProvider()
      .then((dto) => {
        if (cancelled) return;
        if (dto) load(dto);
        if (dto && ['homestay', 'cafe', 'shop'].includes(dto.business_type)) listListings({ type: 'driver', limit: 40 }).then((d) => !cancelled && setDrivers(d)).catch(() => {});
      })
      .catch((err: Error) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    // Ratings only feed the preview, so they never hold the form back.
    providerStats()
      .then((st) => !cancelled && st && setRating({ avg: st.average_rating || null, count: st.review_count || 0 }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const type = p?.business_type ?? '';
  const missing = p?.profile_missing ?? [];
  // Matches the server's missingMandatory: 6 car photos; 8 photos for a homestay, cafe or shop.
  const photoGoal = type === 'driver' ? 6 : type === 'homestay' || type === 'cafe' || type === 'shop' ? 8 : 0;
  const photosNote = type === 'driver' ? 'hpPhotosDriver' : type === 'cafe' ? 'hpPhotosCafe' : type === 'shop' ? 'hpPhotosShop' : 'hpPhotosHomestay';

  const upload = async (target: 'cover' | 'avatar' | 'gallery') => {
    setUploading(target);
    try {
      const file = await pickImage(target === 'cover' ? { aspect: [16, 9] } : target === 'avatar' ? { aspect: [1, 1] } : {});
      const url = await uploadListingImage(file.dataUrl, file.filename);
      if (target === 'cover') setCover(url);
      else if (target === 'avatar') setAvatar(url);
      else setImages((prev) => [...prev, url]);
    } catch (err) {
      if (!(err instanceof PickCancelled)) toast.error((err as Error).message);
    } finally {
      setUploading(null);
    }
  };

  // The intro video is a file the traveller plays on the page, not a link.
  const uploadVideo = async () => {
    setUploading('video');
    try {
      const v = await pickVideo('library');
      setVideo(await uploadIntroVideo(v.blob, v.mime));
    } catch (err) {
      if (!(err instanceof PickCancelled)) toast.error((err as Error).message);
    } finally {
      setUploading(null);
    }
  };

  const save = async () => {
    if (!p) return;
    setSaving(true);
    setError(null);
    const num = (v: string) => (v.trim() === '' ? undefined : Number(v));
    const profile: Record<string, unknown> = {
      host_avatar: avatar,
      whatsapp: whatsapp.trim(),
      available,
      languages: languages.split(',').map((s) => s.trim()).filter(Boolean),
      host_bio: bio,
      intro_video: video.trim(),
      social: Object.fromEntries(SOCIAL.map((k) => [k, (social[k] ?? '').trim()]).filter(([, v]) => v)),
      images,
    };
    if (num(experience) !== undefined) profile.experience_years = num(experience);
    if (type === 'driver') {
      Object.assign(profile, {
        vehicle_number: vehicleNumber.trim(),
        license_number: licenseNumber.trim(),
        routes: rowsOut(routes).map((r) => ({ route: r.name, price: r.price, unit: r.unit })),
      });
      if (num(seats) !== undefined) profile.seats = num(seats);
    } else if (type === 'homestay') {
      Object.assign(profile, {
        host_name: hostName.trim(),
        rooms: rowsOut(rooms),
        meals: rowsOut(meals),
        amenities,
        recommended_drivers: recommended,
        home_delivery: homeDelivery,
        // Only labels for photos still in the gallery, as the website saves them.
        photo_kinds: Object.fromEntries(Object.entries(photoKinds).filter(([url, k]) => k && images.includes(url))),
      });
      if (num(capacity) !== undefined) profile.capacity = num(capacity);
    } else if (type === 'guide') {
      Object.assign(profile, { host_name: hostName.trim(), guide_types: guideTypes, services: rowsOut(services), seasons });
      if (gender) profile.gender = gender;
      if (num(age) !== undefined) profile.age = num(age);
    } else if (type === 'cafe') {
      Object.assign(profile, {
        host_name: hostName.trim(),
        menu: rowsOut(menu),
        amenities,
        recommended_drivers: recommended,
        home_delivery: homeDelivery,
      });
    } else if (type === 'shop') {
      Object.assign(profile, {
        host_name: hostName.trim(),
        shop_kind: shopKind.trim(),
        goods: rowsOut(goods).slice(0, MAX_GOODS),
        recommended_drivers: recommended,
        home_delivery: homeDelivery,
      });
    }
    if ((type === 'cafe' || type === 'shop') && num(capacity) !== undefined) profile.capacity = num(capacity);
    const body: Parameters<typeof saveBusinessProfile>[0] = { profile };
    if (businessName.trim() && businessName.trim() !== p.business_name) body.business_name = businessName.trim();
    if (phone.trim() && phone.trim() !== p.contact_phone) body.contact_phone = phone.trim();
    if (cover && cover !== p.images?.[0]) body.cover_image = cover;
    try {
      const updated = await saveBusinessProfile(body);
      setP((prev) => (prev ? { ...prev, ...updated } : updated));
      void syncProvider().catch(() => {});
      toast.success(t('hpSaved'));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const previewData = (): MiniSiteData => {
    const rows = (list: Row[]) =>
      list.filter((r) => r.name.trim()).map((r) => ({ name: r.name, price: Number(r.price) || 0, unit: r.unit, photo: r.photo }));
    const items =
      type === 'driver' ? rows(routes)
      : type === 'homestay' ? [...rows(rooms), ...rows(meals)]
      : type === 'guide' ? rows(services)
      : type === 'cafe' ? rows(menu)
      : type === 'shop' ? rows(goods)
      : [];
    return {
      type,
      name: businessName,
      hostName,
      avatar,
      cover,
      verified: p?.badges ? p.badges.verified : p?.kyc_status === 'verified',
      member: !!p?.badges?.member,
      slug: p?.slug,
      experienceYears: Number(experience) || 0,
      joinedAt: p?.created_at ?? null,
      rating: rating.avg,
      reviewCount: rating.count,
      location: p?.location,
      about: bio,
      video,
      languages: languages.split(',').map((x) => x.trim()).filter(Boolean),
      items,
      gallery: images,
      available,
      homeDelivery: homeDelivery && (type === 'homestay' || type === 'cafe' || type === 'shop'),
    };
  };

  if (loading) {
    return (
      <Screen>
        <ScreenHeader title={t('hpTitle')} />
        <View style={styles.centre}>
          <ActivityIndicator color={colors.pine} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader
        title={t('hpTitle')}
        right={
          <Touch accessibilityRole="button" accessibilityLabel={t('hpPreview')} onPress={() => setShowPreview(true)} style={[styles.smallBtn, styles.row, { gap: 6 }]} testID="profile-preview-open">
            <Eye size={16} color={colors.ink} />
            <Txt font="bodyBold" size={13} color={colors.ink}>
              {t('hpPreview')}
            </Txt>
          </Touch>
        }
      />
      <Modal visible={showPreview} animationType="slide" onRequestClose={() => setShowPreview(false)}>
        <View style={styles.previewHead}>
          <Txt font="bodyBold" size={16} color={colors.ink} style={{ flex: 1 }}>
            {t('miniPreviewTitle')}
          </Txt>
          <Touch accessibilityRole="button" accessibilityLabel="Close" onPress={() => setShowPreview(false)} style={styles.iconBtn} testID="profile-preview-close">
            <X size={20} color={colors.ink} />
          </Touch>
        </View>
        <ScrollView testID="profile-preview">
          <HostMiniSite data={previewData()} />
          <Txt size={12} color={colors.inkSoft} style={{ padding: 16 }}>
            {t('miniPreviewNote')}
          </Txt>
        </ScrollView>
      </Modal>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: navClear + 32 }]}
          keyboardShouldPersistTaps="handled"
          testID="business-profile"
        >
          <Txt size={15} lineHeight={22} color={colors.inkSoft}>
            {t('hpSubtitle')}
          </Txt>

          {missing.length ? (
            <View style={styles.warn} testID="profile-missing">
              <View style={styles.row}>
                <WarningCircle size={20} color="#B7791F" />
                <Txt font="bodyBold" size={15} color={colors.ink}>
                  {t('hpRequiredTitle')}
                </Txt>
              </View>
              {missing.map((m) => (
                <Txt key={m.key} size={14} lineHeight={20} color={colors.ink} style={{ marginTop: 6 }}>
                  • {m.label}
                </Txt>
              ))}
              <Txt size={12} lineHeight={17} color={colors.inkSoft} style={{ marginTop: 8 }}>
                {t('hpRequiredNote')}
              </Txt>
            </View>
          ) : (
            <View style={[styles.okBox, styles.row]} testID="profile-complete">
              <CheckCircle size={20} color={colors.pine} />
              <Txt font="bodySemi" size={14} color={colors.ink} style={{ flex: 1 }}>
                {t('hpRequiredDone')}
              </Txt>
            </View>
          )}

          <Card>
            <ToggleRow
              label={available ? t('hpAvailableOn') : t('hpAvailableOff')}
              note={t('hpAvailableNote')}
              value={available}
              onChange={setAvailable}
              testID="profile-available"
            />
            {type === 'homestay' || type === 'cafe' || type === 'shop' ? (
              <View style={styles.divider}>
                <ToggleRow
                  label={t(type === 'shop' ? 'hpHomeDeliveryShop' : 'hpHomeDelivery')}
                  note={t(type === 'shop' ? 'hpHomeDeliveryShopNote' : type === 'cafe' ? 'hpHomeDeliveryCafeNote' : 'hpHomeDeliveryNote')}
                  value={homeDelivery}
                  onChange={setHomeDelivery}
                />
              </View>
            ) : null}
          </Card>

          <Card title={t('hpAboutYou')}>
            <View style={[styles.row, { gap: 14 }]}>
              {avatar ? (
                <Photo uri={fixMediaUrl(avatar)} label={t('hpYourPhoto')} height={64} width={64} radius={32} />
              ) : (
                <View style={styles.avatarEmpty}>
                  <Txt font="displayBlack" size={24} color="#FFFFFF">
                    {(hostName || businessName || '?').charAt(0).toUpperCase()}
                  </Txt>
                </View>
              )}
              <SmallButton
                label={uploading === 'avatar' ? '…' : type === 'homestay' ? t('hpOwnerPhoto') : t('hpYourPhoto')}
                onPress={() => void upload('avatar')}
              />
            </View>
            <Field label={type === 'homestay' ? t('hpPropertyName') : t('hpBusinessName')} value={businessName} onChange={setBusinessName} />
            {type === 'shop' ? (
              <Field label={t('hpShopKind')} value={shopKind} onChange={setShopKind} placeholder={t('hpShopKindPh')} testID="profile-shop-kind" />
            ) : null}
            {type === 'homestay' || type === 'guide' || type === 'cafe' || type === 'shop' ? (
              <Field
                label={type === 'homestay' ? t('hpHostName') : type === 'guide' ? t('hpYourName') : `${t('hpOwnerName')} *`}
                value={hostName}
                onChange={setHostName}
                testID="profile-host-name"
              />
            ) : null}
            <Field label={t('hpPhone')} value={phone} onChange={setPhone} keyboard="phone-pad" />
            <Field label={t('hpWhatsapp')} hint={t('hpWhatsappHint')} value={whatsapp} onChange={setWhatsapp} keyboard="phone-pad" />
            <Field label={t('hpLanguages')} hint={t('hpLanguagesHint')} value={languages} onChange={setLanguages} />
            <Field label={t('hpExperience')} value={experience} onChange={setExperience} keyboard="number-pad" testID="profile-experience" />
            {type === 'guide' ? (
              <>
                <Field label={t('hpAge')} value={age} onChange={setAge} keyboard="number-pad" />
                <Label text={t('hpGender')} />
                <Chips
                  options={['male', 'female', 'other']}
                  selected={gender ? [gender] : []}
                  onChange={(v) => setGender(v[v.length - 1] ?? '')}
                  label={(o) => t(o === 'male' ? 'genderMale' : o === 'female' ? 'genderFemale' : 'genderOther')}
                />
              </>
            ) : null}
            <Field label={t('hpBio')} value={bio} onChange={setBio} multiline />
            <Label text={t('hpVideo')} />
            <View testID="profile-video" style={{ gap: 8 }}>
              {video && isVideoFile(video) ? <IntroVideo uri={fixMediaUrl(video)} height={180} /> : null}
              {video && !isVideoFile(video) ? (
                <Txt size={12} color={colors.inkSoft}>
                  {t('hpVideoOldLink')}: {video}
                </Txt>
              ) : null}
              <View style={[styles.row, { gap: 12 }]}>
                <Touch accessibilityRole="button" onPress={() => void uploadVideo()} style={[styles.smallBtn, styles.row, { gap: 6 }]} testID="profile-video-upload">
                  {uploading === 'video' ? <ActivityIndicator size="small" color={colors.pine} /> : <VideoCamera size={16} color={colors.ink} />}
                  <Txt font="bodyBold" size={13} color={colors.ink}>
                    {video ? t('hpVideoReplace') : t('hpVideoUpload')}
                  </Txt>
                </Touch>
                {video ? (
                  <Touch accessibilityRole="button" onPress={() => setVideo('')}>
                    <Txt font="bodyBold" size={12} color={colors.inkSoft}>
                      {t('hpVideoRemove')}
                    </Txt>
                  </Touch>
                ) : null}
              </View>
              <Txt size={12} lineHeight={17} color={colors.inkSoft}>
                {t('hpVideoHint')}
              </Txt>
            </View>
            <Label text={t('hpSocial')} />
            {SOCIAL.map((k) => (
              <Field key={k} label={k[0].toUpperCase() + k.slice(1)} value={social[k] ?? ''} onChange={(v) => setSocial((s) => ({ ...s, [k]: v }))} placeholder={k === 'website' ? 'https://' : '@'} />
            ))}
          </Card>

          {type === 'driver' ? (
            <Card title={t('hpVehicle')} testID="profile-driver">
              <Field label={t('hpVehicleNumber')} value={vehicleNumber} onChange={setVehicleNumber} placeholder="WB 74 A 1234" />
              <Field label={t('hpLicenseNumber')} value={licenseNumber} onChange={setLicenseNumber} />
              <Field label={t('hpSeats')} value={seats} onChange={setSeats} keyboard="number-pad" />
              <Txt size={12} lineHeight={17} color={colors.inkSoft}>
                {t('hpVehicleDocsNote')}
              </Txt>
              <Label text={t('hpRoutes')} />
              <RowsEditor rows={routes} onChange={setRoutes} units={['trip', 'day']} placeholder={t('hpRoutePh')} addLabel={t('hpAddRoute')} />
            </Card>
          ) : null}

          {type === 'homestay' ? (
            <Card title={t('hpRoomsFood')} note={t('hpRoomsFoodNote')} testID="profile-homestay">
              <Label text={t('profileRooms')} />
              <RowsEditor rows={rooms} onChange={setRooms} units={['night', 'head']} placeholder={t('hpRoomPh')} addLabel={t('hpAddRoom')} testID="profile-rooms" />
              <Label text={t('profileMeals')} />
              <RowsEditor rows={meals} onChange={setMeals} units={['meal', 'day', 'head']} placeholder={t('hpMealPh')} addLabel={t('hpAddMeal')} testID="profile-meals" />
              <Field label={t('hpCapacity')} value={capacity} onChange={setCapacity} keyboard="number-pad" />
              <Label text={t('hpAmenities')} />
              <AmenityPicker presets={HOMESTAY_AMENITIES} selected={amenities} onChange={setAmenities} />
              <DriverChips drivers={drivers} selected={recommended} onChange={setRecommended} />
            </Card>
          ) : null}

          {type === 'guide' ? (
            <Card title={t('hpGuiding')} testID="profile-guide">
              <Label text={t('hpGuideType')} />
              <Chips options={GUIDE_TYPES} selected={guideTypes} onChange={setGuideTypes} label={(o) => t(guideTypeKey(o) as StringKey)} />
              <Label text={t('hpServices')} />
              <RowsEditor rows={services} onChange={setServices} units={['day', 'trip', 'hour', 'person']} placeholder={t('hpServicePh')} addLabel={t('hpAddService')} testID="profile-services" />
              <Label text={t('hpSeasons')} />
              <Chips options={SEASONS} selected={seasons} onChange={setSeasons} label={(o) => t(seasonKey(o) as StringKey)} />
            </Card>
          ) : null}

          {type === 'cafe' ? (
            <Card title={t('hpMenu')} note={t('hpMenuNote')} testID="profile-cafe">
              <RowsEditor rows={menu} onChange={setMenu} units={MENU_UNITS} placeholder={t('hpMenuPh')} addLabel={t('hpAddMenu')} testID="profile-menu" />
              <Label text={t('hpAmenities')} />
              <AmenityPicker presets={CAFE_AMENITIES} selected={amenities} onChange={setAmenities} />
              <Field label={t('hpCapacityCafe')} value={capacity} onChange={setCapacity} keyboard="number-pad" testID="profile-capacity" />
              <DriverChips drivers={drivers} selected={recommended} onChange={setRecommended} />
            </Card>
          ) : null}

          {type === 'shop' ? (
            <Card title={t('hpGoods')} note={t('hpGoodsNote')} testID="profile-shop">
              <RowsEditor
                rows={goods}
                onChange={setGoods}
                units={GOODS_UNITS}
                placeholder={t('hpGoodsPh')}
                addLabel={t('hpAddGoods')}
                testID="profile-goods"
                max={MAX_GOODS}
                fullNote={t('hpGoodsFull')}
              />
              <Field label={t('hpCapacityShop')} value={capacity} onChange={setCapacity} keyboard="number-pad" testID="profile-capacity" />
              <DriverChips drivers={drivers} selected={recommended} onChange={setRecommended} />
            </Card>
          ) : null}

          <Card
            title={t('hpPhotos')}
            note={photoGoal ? t(photosNote, { count: photoGoal }) : t('hpPhotosOther')}
          >
            <Label text={t('hpCover')} />
            <View style={[styles.row, { gap: 12 }]}>
              {cover ? (
                <Photo uri={fixMediaUrl(cover)} label={t('hpCover')} height={72} width={128} radius={radius.input} />
              ) : (
                <View style={styles.coverEmpty} />
              )}
              <SmallButton label={uploading === 'cover' ? '…' : t('hpChangeCover')} onPress={() => void upload('cover')} />
            </View>
            <Label text={`${t('hpPhotos')}${photoGoal ? ` (${images.length}/${photoGoal})` : ''}`} />
            <View style={styles.gallery}>
              {images.map((uri, i) => (
                <View key={uri + i}>
                  <Photo uri={fixMediaUrl(uri)} label={`${i + 1}`} height={84} width={84} radius={radius.input} />
                  <Touch
                    accessibilityRole="button"
                    accessibilityLabel="Remove photo"
                    onPress={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                    style={styles.removePhoto}
                    // The badge stays small so it doesn't hide the photo; the tap area is 44.
                    hitSlop={10}
                  >
                    <Trash size={14} color="#FFFFFF" />
                  </Touch>
                  {type === 'homestay' ? (
                    <Touch
                      accessibilityRole="button"
                      accessibilityLabel={`${t('photoKindLabel')}: ${photoKinds[uri] ? t(KIND_LABEL[photoKinds[uri]]) : t('photoKindNone')}`}
                      onPress={() => setLabelling(uri)}
                      style={styles.kindPill}
                      // The pill stays small on the photo; the tap area is 44 tall, upwards, clear
                      // of the Remove button in the top corner.
                      hitSlop={{ top: 21, bottom: 4, left: 4, right: 4 }}
                      testID={`photo-kind-${i}`}
                    >
                      <Txt font="bodyBold" size={10} color="#FFFFFF" numberOfLines={1}>
                        {photoKinds[uri] ? t(KIND_LABEL[photoKinds[uri]]) : t('photoKindPick')} ▾
                      </Txt>
                    </Touch>
                  ) : null}
                </View>
              ))}
              <Touch accessibilityRole="button" accessibilityLabel={t('hpAddPhotos')} onPress={() => void upload('gallery')} style={styles.addPhoto}>
                {uploading === 'gallery' ? <ActivityIndicator color={colors.pine} /> : <Plus size={22} color={colors.inkSoft} />}
              </Touch>
            </View>
            {type === 'homestay' ? (
              <Txt size={12} lineHeight={17} color={colors.inkSoft}>{t('photoKindHint')}</Txt>
            ) : null}
          </Card>

          {/* "What this photo shows": the website's label menu on each gallery photo. */}
          <Sheet visible={labelling !== null} onClose={() => setLabelling(null)} title={t('photoKindLabel')}>
            <View style={{ gap: 8 }}>
              {([...PHOTO_KINDS, null] as const).map((kind) => {
                const on = labelling !== null && (photoKinds[labelling] ?? null) === kind;
                return (
                  <Touch
                    key={kind ?? 'none'}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      const url = labelling;
                      if (url !== null) {
                        setPhotoKinds((prev) => {
                          const next = { ...prev };
                          if (kind) next[url] = kind;
                          else delete next[url];
                          return next;
                        });
                      }
                      setLabelling(null);
                    }}
                    style={[styles.kindOption, on && styles.kindOptionOn]}
                    testID={`photo-kind-option-${kind ?? 'none'}`}
                  >
                    <Txt font="bodyBold" size={14} color={on ? colors.button : colors.ink}>
                      {kind ? t(KIND_LABEL[kind]) : t('photoKindNone')}
                    </Txt>
                  </Touch>
                );
              })}
            </View>
          </Sheet>

          <OwnersCard
            onLeft={() => {
              void syncProvider().catch(() => {});
              router.replace('/' as never);
            }}
          />

          {error ? (
            <Txt size={13} lineHeight={19} color={colors.danger} testID="profile-error">
              {error}
            </Txt>
          ) : null}
          <PrimaryButton label={saving ? '…' : t('hpSave')} arrow onPress={() => void save()} disabled={saving} />
          <Touch accessibilityRole="link" onPress={() => router.back()} style={{ alignSelf: 'center', padding: 8 }}>
            <Txt font="bodyBold" size={13} color={colors.pine} style={{ textDecorationLine: 'underline' }}>
              {t('businessGateDashboard')}
            </Txt>
          </Touch>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

/* ── Pieces ───────────────────────────────────────────────────────────────── */

/** Up to ten drivers a homestay, cafe or shop recommends to its guests. */
/**
 * Recommended drivers, as the website's picker: search by name or area, up to 12 matches as cards,
 * up to 10 picked, and how many are picked.
 */
function DriverChips({ drivers, selected, onChange }: { drivers: ListingDTO[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = drivers.filter((d) => !needle || `${d.title ?? ''} ${d.location ?? ''}`.toLowerCase().includes(needle)).slice(0, 12);
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : selected.length < 10 ? [...selected, id] : selected);
  return (
    <View testID="recommended-drivers">
      <Label text={t('hpRecommended')} />
      <View style={styles.driverSearch}>
        <MagnifyingGlass size={16} color={colors.inkSoft} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t('hpFindDriver')}
          placeholderTextColor={colors.textFaint}
          style={styles.driverSearchInput}
          testID="recommended-drivers-search"
        />
      </View>
      <View style={{ gap: 8, marginTop: 10 }}>
        {shown.map((d) => {
          const on = selected.includes(d.id);
          return (
            <Touch
              key={d.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => toggle(d.id)}
              style={[styles.driverCard, on && styles.driverCardOn]}
              testID={`recommended-driver-${d.id}`}
            >
              <Txt font="bodyBold" size={13.5} color={colors.ink} numberOfLines={1}>{d.title}</Txt>
              {d.location ? <Txt size={12.5} color={colors.inkSoft} numberOfLines={1}>{d.location}</Txt> : null}
            </Touch>
          );
        })}
      </View>
      <Txt size={12} color={colors.inkSoft} style={{ marginTop: 8 }} testID="recommended-drivers-count">
        {t(selected.length === 1 ? 'hpDriversSelectedOne' : 'hpDriversSelectedOther', { count: selected.length })}
      </Txt>
    </View>
  );
}

function Card({ title, note, children, testID }: { title?: string; note?: string; children: React.ReactNode; testID?: string }) {
  return (
    <View style={styles.card} testID={testID}>
      {title ? (
        <Txt font="displayBlack" size={20} color={colors.ink}>
          {title}
        </Txt>
      ) : null}
      {note ? (
        <Txt size={13} lineHeight={19} color={colors.inkSoft} style={{ marginTop: 4 }}>
          {note}
        </Txt>
      ) : null}
      <View style={{ gap: 14, marginTop: title || note ? 16 : 0 }}>{children}</View>
    </View>
  );
}

function Label({ text }: { text: string }) {
  return (
    <Txt font="bodyBold" size={11} color={colors.inkSoft} letterSpacing={1.2}>
      {text.toUpperCase()}
    </Txt>
  );
}

function Field({
  label,
  hint,
  value,
  onChange,
  placeholder,
  keyboard,
  multiline,
  testID,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboard?: 'phone-pad' | 'number-pad';
  multiline?: boolean;
  testID?: string;
}) {
  return (
    <View>
      <Label text={label} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        keyboardType={keyboard ?? 'default'}
        multiline={multiline}
        accessibilityLabel={label}
        testID={testID}
        style={[styles.input, multiline && { minHeight: 96, textAlignVertical: 'top' }]}
      />
      {hint ? (
        <Txt size={12} color={colors.inkSoft} style={{ marginTop: 4 }}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

function ToggleRow({ label, note, value, onChange, testID }: { label: string; note?: string; value: boolean; onChange: (v: boolean) => void; testID?: string }) {
  return (
    <View style={[styles.row, { gap: 12 }]}>
      <View style={{ flex: 1 }}>
        <Txt font="bodyBold" size={15} color={colors.ink}>
          {label}
        </Txt>
        {note ? (
          <Txt size={13} lineHeight={19} color={colors.inkSoft}>
            {note}
          </Txt>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        testID={testID}
        accessibilityLabel={label}
        trackColor={{ true: colors.button, false: colors.line }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

/** The website's AmenityPicker: tick the presets, or add your own. */
function AmenityPicker({ presets, selected, onChange }: { presets: string[]; selected: string[]; onChange: (v: string[]) => void }) {
  const { t } = useI18n();
  const [custom, setCustom] = useState('');
  const options = [...presets, ...selected.filter((a) => !presets.includes(a))];
  const add = () => {
    const v = custom.trim();
    if (v && !selected.includes(v)) onChange([...selected, v]);
    setCustom('');
  };
  return (
    <View testID="profile-amenities">
      <Chips options={options} selected={selected} onChange={onChange} label={(o) => o} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <View style={{ flex: 1 }}>
          <Field label={t('hpAmenityCustom')} value={custom} onChange={setCustom} placeholder={t('hpAmenityCustomPh')} testID="profile-amenity-custom" />
        </View>
        <Touch accessibilityRole="button" onPress={add} style={styles.addAmenity} testID="profile-amenity-add">
          <Txt font="bodyBold" size={13} color={colors.cream}>{t('hpAmenityAdd')}</Txt>
        </Touch>
      </View>
    </View>
  );
}

function Chips({ options, selected, onChange, label }: { options: string[]; selected: string[]; onChange: (v: string[]) => void; label: (o: string) => string }) {
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const on = selected.includes(o);
        return (
          <Touch
            key={o}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(on ? selected.filter((x) => x !== o) : [...selected, o])}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Txt font="bodyBold" size={13} color={on ? colors.button : colors.inkSoft} numberOfLines={1}>
              {label(o)}
            </Txt>
          </Touch>
        );
      })}
    </View>
  );
}

function SmallButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Touch accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.smallBtn}>
      <Txt font="bodyBold" size={13} color={colors.ink}>
        {label}
      </Txt>
    </Touch>
  );
}

/** Rows of a name, a price and a unit: routes, rooms, food, a guide's services. */
function RowsEditor({
  rows,
  onChange,
  units,
  placeholder,
  addLabel,
  testID,
  max,
  fullNote,
}: {
  rows: Row[];
  onChange: (r: Row[]) => void;
  units: string[];
  placeholder: string;
  addLabel: string;
  testID?: string;
  /** Most rows allowed (a shop's goods stop at ten); the add button gives way to `fullNote`. */
  max?: number;
  fullNote?: string;
}) {
  const { t } = useI18n();
  const full = max !== undefined && rows.length >= max;
  const [busyRow, setBusyRow] = useState<number | null>(null);
  const addRowPhoto = async (i: number) => {
    setBusyRow(i);
    try {
      const file = await pickImage({ aspect: [4, 3] });
      set(i, { photo: await uploadListingImage(file.dataUrl, file.filename) });
    } catch {
      // Cancelled or failed: the row keeps its old photo.
    } finally {
      setBusyRow(null);
    }
  };
  const set = (i: number, patch: Partial<Row>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <View style={{ gap: 10 }} testID={testID}>
      {rows.map((r, i) => (
        <View key={i} style={styles.rowCard}>
          <View style={[styles.row, { gap: 8 }]}>
            <Touch accessibilityRole="button" accessibilityLabel={t('hpRowPhoto')} onPress={() => void addRowPhoto(i)} style={styles.rowPhoto}>
              {busyRow === i ? (
                <ActivityIndicator size="small" color={colors.pine} />
              ) : r.photo ? (
                <Image source={{ uri: fixMediaUrl(r.photo) }} style={StyleSheet.absoluteFill} />
              ) : (
                <Camera size={16} color={colors.inkSoft} />
              )}
            </Touch>
            <TextInput value={r.name} onChangeText={(v) => set(i, { name: v })} placeholder={placeholder} placeholderTextColor={colors.textFaint} style={[styles.input, { flex: 1, marginTop: 0 }]} accessibilityLabel={placeholder} />
          </View>
          <View style={[styles.row, { gap: 8, marginTop: 8 }]}>
            <TextInput
              value={r.price}
              onChangeText={(v) => set(i, { price: v.replace(/[^0-9]/g, '') })}
              placeholder="₹"
              placeholderTextColor={colors.textFaint}
              keyboardType="number-pad"
              style={[styles.input, { flex: 1, marginTop: 0 }]}
              accessibilityLabel={t('hpPrice')}
            />
            <Touch
              accessibilityRole="button"
              onPress={() => set(i, { unit: units[(units.indexOf(r.unit) + 1) % units.length] })}
              style={styles.unitBtn}
            >
              <Txt font="bodyBold" size={13} color={colors.ink}>
                {t(unitKey(r.unit))}
              </Txt>
            </Touch>
            <Touch accessibilityRole="button" accessibilityLabel="Remove" onPress={() => onChange(rows.filter((_, j) => j !== i))} style={styles.iconBtn}>
              <Trash size={18} color={colors.inkSoft} />
            </Touch>
          </View>
        </View>
      ))}
      {full ? (
        <Txt size={12} lineHeight={17} color={colors.inkSoft}>
          {fullNote}
        </Txt>
      ) : (
        <Touch accessibilityRole="button" onPress={() => onChange([...rows, { name: '', price: '', unit: units[0] }])} style={[styles.smallBtn, styles.row, { alignSelf: 'flex-start', gap: 6 }]}>
          <Plus size={16} color={colors.ink} />
          <Txt font="bodyBold" size={13} color={colors.ink}>
            {addLabel}
          </Txt>
        </Touch>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingTop: 8, gap: 16, width: '100%', maxWidth: formMax, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  warn: { padding: 16, borderRadius: radius.card, borderWidth: 1, borderColor: '#F0B90B', backgroundColor: '#FFF8E1' },
  okBox: { padding: 14, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  card: { padding: 18, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.mist },
  previewHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: '#FFFFFF' },
  rowPhoto: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  divider: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  input: {
    marginTop: 6,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontSize: 15,
  },
  driverSearch: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, paddingHorizontal: 14, minHeight: 48, borderRadius: radius.input, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  driverSearchInput: { flex: 1, color: colors.ink, fontSize: 15, paddingVertical: 10 },
  driverCard: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  driverCardOn: { borderColor: colors.button, backgroundColor: 'rgba(31,102,86,0.08)' },
  kindPill: { position: 'absolute', left: 4, bottom: 4, maxWidth: 76, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(20,32,26,0.7)' },
  kindOption: { paddingHorizontal: 16, paddingVertical: 13, borderRadius: radius.input, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  kindOptionOn: { borderColor: colors.button, backgroundColor: 'rgba(31,102,86,0.12)' },
  addAmenity: { alignSelf: 'flex-end', height: 44, paddingHorizontal: 16, borderRadius: radius.input, backgroundColor: colors.button, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, maxWidth: '100%', minHeight: touch, justifyContent: 'center' },
  chipOn: { borderColor: colors.button, backgroundColor: 'rgba(31,102,86,0.12)' },
  smallBtn: { paddingHorizontal: 16, minHeight: touch, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  avatarEmpty: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.pine, alignItems: 'center', justifyContent: 'center' },
  coverEmpty: { width: 128, height: 72, borderRadius: radius.input, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, backgroundColor: colors.surface },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  removePhoto: { position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(20,32,26,0.7)', alignItems: 'center', justifyContent: 'center' },
  addPhoto: { width: 84, height: 84, borderRadius: radius.input, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  rowCard: { padding: 10, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  unitBtn: { minHeight: 48, paddingHorizontal: 12, justifyContent: 'center', borderRadius: radius.input, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.mist },
  iconBtn: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
});
