import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { ApiError, isApiEnabled } from '@/api/client';
import {
  createListing,
  getListing,
  updateListing,
  uploadListingImage,
  verifyListingLocation,
} from '@/api/endpoints';
import type { BusinessType } from '@/api/types';
import {
  Card,
  FilterPill,
  PrimaryButton,
  Screen,
  ScreenHeader,
  Slab,
  Txt,
  useToast,
} from '@/components';
import { PickCancelled, pickImage } from '@/media/pick';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { hostGate, type HostGate } from '@/lib/hostGate';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { listingMissing } from '@/lib/setupForm';
import { PaymentCancelled } from '@/payments/razorpay';
import { FormField } from '@/provider/form/FormField';
import { MapsLinkVerify } from '@/provider/form/MapsLinkVerify';
import { PhotoField } from '@/provider/form/PhotoField';
import { PlaceField, usePlacePicker } from '@/provider/form/PlaceField';
import { roleCopy } from '@/provider/form/roleCopy';
import { useStore } from '@/state/store';
import { colors, formMax } from '@/theme';

/**
 * P9 · LISTING EDITOR — create or edit one listing.
 *
 * The form is the one host setup uses (same fields, order, location picker and photo tile), so a
 * host's fifth listing is made exactly like their first. A new listing is only offered once the
 * host can publish it; before that the screen shows the single step that is missing instead of a
 * form the server would refuse.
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

export default function ListingEditor() {
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
  const { state } = useStore();
  const { id } = useLocalSearchParams<{ id?: string }>();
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

  const copy = roleCopy(type);
  const gate = editing ? null : hostGate(state.provider, { apiEnabled: isApiEnabled() });

  useEffect(() => {
    if (!editing) return;
    let cancelled = false;
    const controller = new AbortController();

    getListing(id as string, controller.signal)
      .then((dto) => {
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

  /** Checks a Google Maps link against the saved listing now, rather than on save. */
  const verifyLink = async (mapsUrl: string) => {
    const pin = await verifyListingLocation(id as string, mapsUrl);
    place.setPin({ latitude: pin.latitude, longitude: pin.longitude, source: 'saved', label: place.location, verified: true });
    toast.success(t('verifyLocationDone'));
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
      } else {
        await createListing({ ...body, type, latitude: pin.latitude, longitude: pin.longitude });
      }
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
          <ActivityIndicator color={colors.green} />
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

  return (
    <Screen>
      <ScreenHeader title={editing ? t('editListing') : t('addListing')} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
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

          {editing && !place.pin?.verified ? <MapsLinkVerify onVerify={verifyLink} /> : null}

          {error ? (
            <Txt size={12.5} lineHeight={18} color={colors.danger} style={{ marginTop: 12 }}>
              {error}
            </Txt>
          ) : null}

          <View style={{ marginTop: 20 }}>
            <PrimaryButton
              label={saving ? t('savingListing') : editing ? t('saveListing') : t('publishListing')}
              onPress={() => void save()}
              disabled={saving || uploading}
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
      <Txt size={13} lineHeight={19} color={colors.textMuted} style={{ marginTop: 8 }}>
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
                <Txt font="bodyBold" size={11} color={done || now ? colors.cream : colors.textFaint}>
                  {done ? '✓' : i + 1}
                </Txt>
              </View>
              <Txt
                font={now ? 'bodyBold' : 'body'}
                size={13}
                color={now ? colors.text : done ? colors.textMuted : colors.textFaint}
                style={done ? { textDecorationLine: 'line-through' } : undefined}
              >
                {t(key)}
              </Txt>
            </View>
          );
        })}
      </View>
      {error ? (
        <Txt size={12.5} lineHeight={18} color={colors.danger} style={{ marginTop: 12 }}>
          {error}
        </Txt>
      ) : null}
      <View style={{ marginTop: 16 }}>
        <PrimaryButton label={busy ? t('savingListing') : t(step.cta)} onPress={step.go} disabled={busy} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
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
  gate: { marginTop: 12, padding: 20 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepDone: { backgroundColor: colors.green, borderColor: colors.green },
  stepNow: { backgroundColor: colors.ink, borderColor: colors.ink },
});
