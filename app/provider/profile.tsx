import type { ScrollViewInstance } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { CaretDown } from 'phosphor-react-native/src/icons/CaretDown';
import { CaretRight } from 'phosphor-react-native/src/icons/CaretRight';
import { CaretUp } from 'phosphor-react-native/src/icons/CaretUp';
import { Check } from 'phosphor-react-native/src/icons/Check';
import { Plus } from 'phosphor-react-native/src/icons/Plus';
import { WarningCircle } from 'phosphor-react-native/src/icons/WarningCircle';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { AgText, SeeAll, SelectField, useAg, useAgStyles, type Ag } from '@/ag';
import { getAppStatus, listListings, myInviteCode, myProvider, saveBusinessProfile, setListingTaking, updateProfile, uploadListingImage } from '@/api/endpoints';
import type { ListingDTO, ProviderDTO } from '@/api/types';
import { Photo, PrimaryButton, Screen, ScreenHeader, Touch, Txt, useToast } from '@/components';
import { useNavClearance } from '@/components/useNavClearance';
import { useMyListings } from '@/data/useMyListings';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { experienceOptions, languageOptions, last10, splitLangs } from '@/lib/myListings';
import { pickImage, PickCancelled } from '@/media/pick';
import { InviteHostCard } from '@/provider/InviteHostCard';
import type { MissingItem } from '@/provider/listingApi';
import { Card, Chips, DriverChips, Field, Label, makeFormStyles, numStr, SmallButton, str, ToggleRow } from '@/provider/profileFields';
import { useStore } from '@/state/store';
import { formMax, radius, touch } from '@/theme';

/**
 * The host's business profile, kept to the basics as on the website's /provider/profile
 * (pages/ProviderProfile.tsx, decision 2026-11-26): what is the same for the whole business (its
 * name, phone, WhatsApp and cover, the person behind it), saved through PATCH /providers/me
 * (`profile`), which checks each field and copies it onto every listing.
 *
 * Everything about one listing (its offers, photos, membership, a car's numbers, a guide's kinds and
 * seasons, a driver's pickup areas, the co-owners) lives on that listing's editor
 * (app/provider/listing-editor.tsx), opened from the list here.
 *
 * No kind is the business's "main" one: what the profile asks follows every kind the business runs
 * (its business_type and the type of each listing), and the server checks it the same way.
 */

/** Where a checklist item is fixed: on a listing's editor. Anything else is in About you here. */
const FIX_ON_LISTING = new Set(['images', 'services', 'rooms', 'menu', 'goods']);

const KIND_KEY: Record<string, StringKey> = {
  homestay: 'roleHomestay',
  driver: 'roleDriver',
  guide: 'roleGuide',
  cafe: 'roleCafe',
  shop: 'roleShop',
};

/** The four languages' names, as the website shows them (hostProfile.lang_<name>). */
const LANG_KEY: Record<string, StringKey> = {
  english: 'mlLangEnglish',
  hindi: 'mlLangHindi',
  nepali: 'mlLangNepali',
  bengali: 'mlLangBengali',
};

export default function BusinessProfile() {
  const ag = useAg();
  const { c } = ag;
  const styles = useAgStyles(makeStyles);
  const formStyles = useAgStyles(makeFormStyles);
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
  const navClear = useNavClearance();
  const { state, syncProvider, refreshUser } = useStore();
  const { listings: myListings, reload: reloadListings } = useMyListings();

  const [p, setP] = useState<ProviderDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [cover, setCover] = useState('');
  const [avatar, setAvatar] = useState('');
  // A photo picked or removed but not saved yet: the page says Save puts it everywhere (website 2026-12-03).
  const [photoPending, setPhotoPending] = useState(false);
  const [hostName, setHostName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  // An empty WhatsApp means "same as the phone" (the server and the public page read it so).
  const [sameWhatsapp, setSameWhatsapp] = useState(true);
  const [available, setAvailable] = useState(true);
  const [languages, setLanguages] = useState('');
  const [experience, setExperience] = useState('');
  const [bio, setBio] = useState('');
  const [recommended, setRecommended] = useState<string[]>([]);
  const [homeDelivery, setHomeDelivery] = useState(false);
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [shopKind, setShopKind] = useState('');
  const [drivers, setDrivers] = useState<ListingDTO[]>([]);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  // TEMPORARY(legal-pause), as the website's useAppStatus(): home delivery shows only while the server's switch is on.
  const [deliveryOn, setDeliveryOn] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);

  const scrollRef = useRef<ScrollViewInstance>(null);
  const [aboutY, setAboutY] = useState(0);

  const load = (dto: ProviderDTO) => {
    const e = (dto.extras ?? {}) as Record<string, any>;
    setP(dto);
    setBusinessName(dto.business_name ?? '');
    setPhone(dto.contact_phone ?? '');
    setCover(dto.images?.[0] ?? '');
    // Businesses created before host_avatar existed use the account DP until it is saved here.
    setAvatar(str(e.host_avatar) || state.user.avatar || '');
    setHostName(str(e.host_name));
    setWhatsapp(str(e.whatsapp));
    setSameWhatsapp(!e.whatsapp || last10(e.whatsapp) === last10(dto.contact_phone));
    setAvailable(e.available !== false);
    setLanguages((Array.isArray(e.languages) ? e.languages : []).join(', '));
    setExperience(numStr(e.experience_years));
    setBio(str(e.host_bio));
    setRecommended(Array.isArray(e.recommended_drivers) ? e.recommended_drivers : []);
    setHomeDelivery(e.home_delivery === true);
    setAge(numStr(e.age));
    setGender(str(e.gender));
    setShopKind(str(e.shop_kind));
  };

  useEffect(() => {
    let cancelled = false;
    myProvider()
      .then((dto) => {
        if (cancelled) return;
        if (dto) load(dto);
      })
      .catch((err: Error) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    myInviteCode().then((c) => !cancelled && setInviteCode(c)).catch(() => {});
    // If the status cannot be read, the paused feature stays hidden (the website's fallback).
    getAppStatus().then((s) => !cancelled && setDeliveryOn(s?.home_delivery === true)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Back from a listing's editor: its photos and prices may have changed, and with them the
  // checklist. Only the provider row is re-read, so edits typed here are kept.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focused.current) {
        focused.current = true;
        return;
      }
      reloadListings();
      myProvider().then((dto) => dto && setP((prev) => (prev ? { ...prev, profile_missing: dto.profile_missing } : dto))).catch(() => {});
    }, [reloadListings])
  );

  const type = p?.business_type ?? '';
  const missing = (p?.profile_missing ?? []) as MissingItem[];

  // This business's own listings, oldest first (only these can be saved through the profile).
  const listings = useMemo(
    () =>
      myListings
        .filter((l) => l.id && (!p?.id || !l.provider_id || l.provider_id === p.id))
        .sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''))),
    [myListings, p?.id]
  );
  const first = listings.find((l) => l.type === type) ?? listings[0] ?? null;
  // Grouped by kind, the business's sign-up kind first, then in the order they were added.
  const listingGroups = useMemo(() => {
    const groups = new Map<string, Partial<ListingDTO>[]>();
    if (type) groups.set(type, []);
    for (const l of listings) groups.set(String(l.type), [...(groups.get(String(l.type)) ?? []), l]);
    return [...groups.entries()].filter(([, g]) => g.length > 0);
  }, [listings, type]);
  // Every kind the business runs, none of them the "main" one.
  const kinds = useMemo(() => [...new Set([type, ...listings.map((l) => String(l.type ?? ''))].filter(Boolean))], [type, listings]);
  const runs = (k: string) => kinds.includes(k);
  const sells = runs('cafe') || runs('shop');
  const recommendsDrivers = runs('homestay') || sells;
  const asksHostName = runs('homestay') || runs('guide') || sells;
  // Saved as paused for the whole business (the old business-wide switch): offered only to undo it.
  const pausedAll = (p?.extras as Record<string, unknown> | undefined)?.available === false;

  useEffect(() => {
    if (!recommendsDrivers || drivers.length) return;
    let cancelled = false;
    listListings({ type: 'driver', limit: 40 })
      .then((d) => !cancelled && setDrivers(d))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [recommendsDrivers, drivers.length]);

  const openListing = (id?: string) => {
    if (id) router.push(`/provider/listing-editor?id=${id}`);
  };

  /** A checklist item's Edit: the listing it names (else the first one), or About you here. */
  const fix = (m: MissingItem) => {
    if (FIX_ON_LISTING.has(m.key)) {
      const on = (m.listing_id && listings.find((l) => l.id === m.listing_id)) || first;
      if (on) openListing(on.id);
      return;
    }
    scrollRef.current?.scrollTo({ y: Math.max(aboutY - 12, 0), animated: true });
  };

  // Each listing's own Taking bookings switch, saved at once (the server checks only this one), as on the dashboard.
  const setTaking = async (id: string, on: boolean) => {
    setSwitching(id);
    try {
      await setListingTaking(id, on);
      reloadListings();
    } catch (err) {
      setError((err as Error).message || t('mlCouldNotSave'));
    } finally {
      setSwitching(null);
    }
  };

  const upload = async (target: 'cover' | 'avatar') => {
    setUploading(target);
    try {
      const file = await pickImage(target === 'cover' ? { aspect: [16, 9] } : { aspect: [1, 1] });
      const url = await uploadListingImage(file.dataUrl, file.filename);
      if (target === 'cover') setCover(url);
      else {
        setAvatar(url);
        setPhotoPending(true);
      }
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
    // Only what is the whole business's: a listing's offers and photos are saved on its own editor.
    const profile: Record<string, unknown> = {
      host_avatar: avatar,
      whatsapp: sameWhatsapp ? '' : whatsapp.trim(),
      languages: languages.split(',').map((s) => s.trim()).filter(Boolean),
      host_bio: bio,
      // The intro video and social links are no longer offered (as on the website): saving clears them.
      intro_video: '',
      social: {},
    };
    if (num(experience) !== undefined) profile.experience_years = num(experience);
    // `available` is copied onto every listing by the server, so it is sent only to undo a
    // business-wide pause; otherwise a profile save would switch each paused listing back on.
    if (pausedAll) profile.available = available;
    if (asksHostName) profile.host_name = hostName.trim();
    if (recommendsDrivers) profile.recommended_drivers = recommended;
    if (sells) profile.home_delivery = homeDelivery;
    if (runs('shop')) profile.shop_kind = shopKind.trim();
    if (runs('guide')) {
      if (gender) profile.gender = gender;
      if (num(age) !== undefined) profile.age = num(age);
    }
    const body: Parameters<typeof saveBusinessProfile>[0] = { profile };
    if (businessName.trim() && businessName.trim() !== p.business_name) body.business_name = businessName.trim();
    if (phone.trim() && phone.trim() !== p.contact_phone) body.contact_phone = phone.trim();
    if (cover && cover !== p.images?.[0]) body.cover_image = cover;
    try {
      const updated = await saveBusinessProfile(body);
      // The public host site and account/profile UI share one DP; write both so neither can drift.
      if (avatar !== (state.user.avatar ?? '')) {
        await updateProfile({ avatar: avatar || null });
        await refreshUser();
      }
      setP((prev) => (prev ? { ...prev, ...updated } : updated));
      void syncProvider().catch(() => {});
      reloadListings();
      setPhotoPending(false);
      toast.success(t('hpSaved'));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Screen>
        <ScreenHeader title={t('hpTitle')} />
        <View style={styles.centre}>
          <ActivityIndicator color={c.r} />
        </View>
      </Screen>
    );
  }

  // One kind: its own word for the name ("Property name"); several: the business's name.
  const nameLabel = kinds.length > 1 ? t('hpBusinessName') : type === 'homestay' ? t('hpPropertyName') : t('hpBusinessName');
  const hostNameLabel = runs('homestay') ? t('hpHostName') : sells ? `${t('hpOwnerName')} *` : t('hpYourName');

  return (
    <Screen>
      <ScreenHeader title={t('hpTitle')} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.body, { paddingBottom: navClear + 32 }]}
          keyboardShouldPersistTaps="handled"
          testID="business-profile"
        >
          <Txt size={15} lineHeight={22} color={c.ink7}>
            {t('hpSubtitle')}
          </Txt>

          {!p && error ? (
            <Txt size={13} lineHeight={19} color={c.fail}>
              {t('hpLoadFailed')}
            </Txt>
          ) : null}

          {missing.length ? (
            <View style={styles.warn} testID="profile-missing">
              <View style={formStyles.row}>
                <WarningCircle size={20} color={c.pending} />
                <Txt font="bodyBold" size={15} color={c.inkStrong}>
                  {t('hpRequiredTitle')}
                </Txt>
              </View>
              {missing.map((m, i) => (
                <View key={`${m.key}-${m.listing_id ?? i}`} style={[formStyles.row, { marginTop: 6, alignItems: 'flex-start' }]}>
                  <Txt size={14} lineHeight={20} color={c.inkStrong} style={{ flex: 1 }}>
                    • {m.label}
                    {m.listing_title && listings.length > 1 ? ` · ${m.listing_title}` : ''}
                  </Txt>
                  <Touch accessibilityRole="link" onPress={() => fix(m)} hitSlop={12} testID={`profile-missing-fix-${m.key}`}>
                    <Txt font="bodyBold" size={13} color={c.r} style={{ textDecorationLine: 'underline' }}>
                      {t('hpFixEdit')}
                    </Txt>
                  </Touch>
                </View>
              ))}
              <Txt size={12} lineHeight={17} color={c.ink7} style={{ marginTop: 8 }}>
                {t('hpRequiredNote')}
              </Txt>
            </View>
          ) : null}

          {/* Taking bookings is per listing (each row below). The business-wide switch shows
              only for a host who paused everything with it, so they can undo it. */}
          {pausedAll || (deliveryOn && sells) ? (
            <Card>
              {pausedAll ? (
                <>
                  <ToggleRow
                    label={available ? t('hpAvailableOn') : t('hpAvailableOff')}
                    note={t('hpUnpauseNote')}
                    value={available}
                    onChange={setAvailable}
                    testID="profile-available"
                  />
                </>
              ) : null}
              {/* TEMPORARY(legal-pause): hidden while delivery is paused; the saved setting is kept and returns with it. */}
              {deliveryOn && sells ? (
                <View style={pausedAll ? formStyles.divider : undefined}>
                  <ToggleRow
                    label={t(runs('cafe') ? 'hpHomeDelivery' : 'hpHomeDeliveryShop')}
                    note={t(runs('cafe') ? 'hpHomeDeliveryCafeNote' : 'hpHomeDeliveryShopNote')}
                    value={homeDelivery}
                    onChange={setHomeDelivery}
                    testID="profile-home-delivery"
                  />
                </View>
              ) : null}
            </Card>
          ) : null}

          {/* The business itself: its name and how guests reach it. */}
          <Card title={t('hpBusiness')} testID="profile-business">
            <Field label={nameLabel} value={businessName} onChange={setBusinessName} />
            {runs('shop') ? (
              <Field label={t('hpShopKind')} value={shopKind} onChange={setShopKind} placeholder={t('hpShopKindPh')} testID="profile-shop-kind" />
            ) : null}
            <Field label={t('hpPhone')} value={phone} onChange={setPhone} keyboard="phone-pad" />
            {/* Usually the same number the host signed in with (the code came on WhatsApp): a tick, not a second entry. */}
            <View style={{ gap: 8 }}>
              <Label text={t('hpWhatsapp')} />
              <Touch
                accessibilityRole="checkbox"
                accessibilityState={{ checked: sameWhatsapp }}
                onPress={() => setSameWhatsapp((v) => !v)}
                style={[formStyles.row, { gap: 10, minHeight: touch }]}
                testID="profile-same-whatsapp"
              >
                <View style={[styles.tick, sameWhatsapp && styles.tickOn]}>
                  {sameWhatsapp ? <Check size={14} color={c.onR} weight="bold" /> : null}
                </View>
                <Txt size={14} color={c.ink7}>{t('mlSameAsPhone')}</Txt>
              </Touch>
              {!sameWhatsapp ? (
                <Field label={t('hpWhatsapp')} value={whatsapp} onChange={setWhatsapp} keyboard="phone-pad" placeholder="98765 43210" testID="profile-whatsapp" />
              ) : null}
            </View>
            <Label text={t('hpCover')} />
            <View style={[formStyles.row, { gap: 12 }]}>
              {cover ? (
                <Photo uri={fixMediaUrl(cover)} label={t('hpCover')} height={72} width={128} radius={radius.input} />
              ) : (
                <View style={styles.coverEmpty} />
              )}
              <SmallButton label={uploading === 'cover' ? '…' : t('hpChangeCover')} onPress={() => void upload('cover')} testID="profile-cover" />
            </View>
          </Card>

          {/* The person behind it: what travellers read before they ask. */}
          <View onLayout={(e) => setAboutY(e.nativeEvent.layout.y)}>
            <Card title={t('hpAboutYou')} testID="profile-about">
              <View style={[formStyles.row, { gap: 14 }]}>
                {avatar ? (
                  <Photo uri={fixMediaUrl(avatar)} label={t('hpYourPhoto')} height={64} width={64} radius={32} />
                ) : (
                  <View style={styles.avatarEmpty}>
                    <Txt font="displayBlack" size={24} color={c.onR}>
                      {(hostName || businessName || '?').charAt(0).toUpperCase()}
                    </Txt>
                  </View>
                )}
                <SmallButton
                  label={uploading === 'avatar' ? '…' : runs('homestay') ? t('hpOwnerPhoto') : t('hpYourPhoto')}
                  onPress={() => void upload('avatar')}
                />
                {avatar ? (
                  <SmallButton
                    label={t('hpRemovePhoto')}
                    onPress={() => {
                      setAvatar('');
                      setPhotoPending(true);
                    }}
                    testID="profile-photo-remove"
                  />
                ) : null}
              </View>
              {photoPending ? (
                <Txt size={13} lineHeight={19} color={c.r} testID="profile-photo-pending">
                  {t('h3PhotoPending')}
                </Txt>
              ) : null}
              {asksHostName ? (
                <Field label={hostNameLabel} value={hostName} onChange={setHostName} testID="profile-host-name" />
              ) : null}
              {/* Tap to pick: the four languages the website speaks. One saved earlier outside them stays as a chip. */}
              <View testID="profile-languages">
                <Label text={t('hpLanguages')} />
                <View style={{ marginTop: 8 }}>
                  <Chips
                    options={languageOptions(splitLangs(languages))}
                    selected={splitLangs(languages)}
                    onChange={(v) => setLanguages(v.join(', '))}
                    label={(o) => (LANG_KEY[o.toLowerCase()] ? t(LANG_KEY[o.toLowerCase()]) : o)}
                  />
                </View>
              </View>
              <SelectField
                label={t('hpExperience')}
                value={experience}
                onChange={(v) => setExperience(v)}
                placeholder={t('mlChoose')}
                options={[
                  { value: '', label: t('mlChoose') },
                  ...experienceOptions(experience).map((n) => ({
                    value: String(n),
                    label: n === 0 ? t('mlExpNew') : t(n === 1 ? 'mlExpOne' : 'mlExpN', { count: n }),
                  })),
                ]}
                testID="profile-experience"
              />
              {runs('guide') ? (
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
            </Card>
          </View>

          {/* Every listing the business runs, of any kind, grouped by kind. */}
          <Card testID="profile-properties">
            <View>
              <View style={[formStyles.row, { justifyContent: 'space-between', gap: 12 }]}>
                <AgText variant="section" accessibilityRole="header" style={{ flexShrink: 1 }}>{t('hpListingsTitle')}</AgText>
                {/* The fuller view: each listing's status, offers, photos and requests as cards. */}
                <SeeAll label={t('mlSeeAll')} onPress={() => router.push('/provider/listings')} testID="profile-see-listings" />
              </View>
              <AgText variant="small" style={{ marginTop: 4 }}>{t('hpListingsNote')}</AgText>
            </View>
            {listingGroups.map(([kind, group]) => (
              <View key={kind} style={{ gap: 8 }} testID={`profile-listings-${kind}`}>
                {listingGroups.length > 1 ? <Label text={`${KIND_KEY[kind] ? t(KIND_KEY[kind]) : kind} · ${group.length}`} /> : null}
                {group.map((l) => {
                  const ex = (l.extras ?? {}) as Record<string, unknown>;
                  const pics = Array.isArray(ex.images) ? ex.images.length : 0;
                  const on = ex.available !== false;
                  const price = Number(l.price) || 0;
                  return (
                    // The row opens the listing's editor; its Taking bookings switch sits beside it, not inside the link.
                    <View key={l.id} style={styles.listing} testID="profile-listing">
                    <Touch
                      accessibilityRole="button"
                      accessibilityLabel={l.title}
                      onPress={() => openListing(l.id)}
                      style={styles.listingMain}
                    >
                      {l.image ? (
                        <Photo uri={fixMediaUrl(l.image)} label={l.title ?? ''} height={52} width={52} radius={12} />
                      ) : (
                        <View style={styles.listingPic} />
                      )}
                      <View style={{ flex: 1 }}>
                        <Txt font="bodyBold" size={14} color={c.inkStrong} numberOfLines={1}>
                          {l.title}
                        </Txt>
                        <Txt size={12.5} color={c.ink7} numberOfLines={1}>
                          {[l.location, price > 0 ? t('hpListingFrom', { price: price.toLocaleString('en-IN') }) : ''].filter(Boolean).join(' · ')}
                        </Txt>
                        <Txt size={12} color={on ? c.ink7 : c.fail} numberOfLines={1}>
                          {on ? t('hpListingPhotos', { count: pics }) : t('hpListingPaused')}
                        </Txt>
                      </View>
                      <CaretRight size={18} color={c.ink7} />
                    </Touch>
                    <Switch
                      value={on}
                      disabled={switching === l.id}
                      onValueChange={(v) => void setTaking(String(l.id), v)}
                      accessibilityLabel={`${t('mlTaking')}: ${l.title ?? ''}`}
                      trackColor={{ true: c.r, false: c.hairline }}
                      thumbColor="#FFFFFF" // the switch knob stays white on the track, on or off
                      testID={`profile-listing-taking-${l.id}`}
                    />
                    </View>
                  );
                })}
              </View>
            ))}
            <Touch
              accessibilityRole="button"
              onPress={() => router.push('/provider/setup?add=1' as never)}
              style={[formStyles.smallBtn, formStyles.row, { alignSelf: 'flex-start', gap: 6 }]}
              testID="profile-add-listing"
            >
              <Plus size={16} color={c.inkStrong} />
              <Txt font="bodyBold" size={13} color={c.inkStrong}>
                {t('hpAddListing')}
              </Txt>
            </Touch>
          </Card>

          {/* The rest, folded away: who drives guests on (homestays, cafes, shops) and inviting another host. */}
          <View style={[formStyles.card, { backgroundColor: ag.c.creme, borderColor: ag.c.warmline, boxShadow: ag.shadow.warm }]} testID="profile-more">
            <Touch
              accessibilityRole="button"
              accessibilityState={{ expanded: moreOpen }}
              onPress={() => setMoreOpen((o) => !o)}
              style={[formStyles.row, { minHeight: touch }]}
              testID="profile-more-toggle"
            >
              <AgText variant="section" style={{ flex: 1 }}>{t('hpMore')}</AgText>
              {moreOpen ? <CaretUp size={18} color={c.inkStrong} /> : <CaretDown size={18} color={c.inkStrong} />}
            </Touch>
            {moreOpen ? (
              <View style={{ gap: 14, marginTop: 12 }}>
                {recommendsDrivers ? <DriverChips drivers={drivers} selected={recommended} onChange={setRecommended} /> : null}
                {inviteCode ? <InviteHostCard code={inviteCode} /> : null}
              </View>
            ) : null}
          </View>

          {error && p ? (
            <Txt size={13} lineHeight={19} color={c.fail} testID="profile-error">
              {error}
            </Txt>
          ) : null}
          <PrimaryButton label={saving ? '…' : photoPending ? t('h3SavePhoto') : t('hpSave')} arrow onPress={() => void save()} disabled={saving || !p || !!uploading} />
          <Touch accessibilityRole="link" onPress={() => router.back()} style={{ alignSelf: 'center', padding: 8 }}>
            <Txt font="bodyBold" size={13} color={c.r} style={{ textDecorationLine: 'underline' }}>
              {t('businessGateDashboard')}
            </Txt>
          </Touch>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingTop: 8, gap: 16, width: '100%', maxWidth: formMax, alignSelf: 'center' },
  warn: { padding: 16, borderRadius: radius.card, borderWidth: 1, borderColor: c.pending, backgroundColor: c.pendingBg },
  avatarEmpty: { width: 64, height: 64, borderRadius: 32, backgroundColor: c.r, alignItems: 'center', justifyContent: 'center' },
  coverEmpty: { width: 128, height: 72, borderRadius: radius.input, borderWidth: 1, borderStyle: 'dashed', borderColor: c.hairline, backgroundColor: c.surface },
  listing: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, minHeight: touch, borderRadius: radius.card, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
  listingMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: touch },
  tick: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: c.outline, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: c.r, borderColor: c.r },
  listingPic: { width: 52, height: 52, borderRadius: 12, backgroundColor: c.soft, borderWidth: 1, borderColor: c.hairline },
});
