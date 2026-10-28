import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';

import { ApiError } from '@/api/client';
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
  LocationCard,
  Photo,
  PrimaryButton,
  Screen,
  ScreenHeader,
  Slab,
  Touch,
  Txt,
  useToast,
} from '@/components';
import { PickCancelled, pickImage } from '@/media/pick';
import { useI18n } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';
import { colors, formMax, radius } from '@/theme';

/**
 * P9 · LISTING EDITOR — create or edit one listing.
 *
 * `type` is only offered on create. The backend refuses to re-type an existing listing, so that a
 * provider cannot convert one of their own into an (admin-only) tourist spot after the fact; the
 * form mirrors that rather than offering a control whose change would be silently dropped.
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
  const { state, completeProviderRegistration } = useStore();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = typeof id === 'string' && id.length > 0;

  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<BusinessType>(
    (state.provider?.role as BusinessType) ?? 'homestay'
  );
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [price, setPrice] = useState('');
  const [image, setImage] = useState('');
  // The pin the listing already has, so an edit shows where it is and whether it is verified.
  const [pin, setPin] = useState<{ lat: number; lng: number; verified: boolean } | null>(null);
  const [mapsUrl, setMapsUrl] = useState('');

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
        setLocation(dto.location ?? '');
        setPrice(dto.price ? String(dto.price) : '');
        setImage(fixMediaUrl(dto.image) ?? '');
        setPin(
          typeof dto.latitude === 'number' && typeof dto.longitude === 'number'
            ? {
                lat: dto.latitude,
                lng: dto.longitude,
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
  }, [editing, id]);

  const parsedPrice = price.trim() === '' ? 0 : Number(price.replace(/[^0-9.]/g, ''));
  const priceValue = Number.isFinite(parsedPrice) ? parsedPrice : 0;
  // A stay or a ride at ₹0 is bookable by a guest; the setup flow already refuses it, so the
  // editor does too. Cafés and shops quote a rough "for two", which can reasonably be blank.
  const needsPrice = type === 'homestay' || type === 'driver';
  const registrationComplete = state.provider?.planActive === true;
  const planLive = state.provider?.planLive !== false;
  const verificationComplete = state.provider?.kycStatus === 'verified';
  // The settled registration creates the first listing privately. Further listings are only
  // available after the verification team has approved the host.
  const canPublishNewListing = registrationComplete && planLive && verificationComplete;
  const valid =
    title.trim().length > 1 &&
    description.trim().length > 9 &&
    location.trim().length > 1 &&
    (!needsPrice || priceValue > 0);

  const onPickPhoto = async () => {
    setError(null);
    try {
      const file = await pickImage();
      setUploading(true);
      // Uploaded immediately rather than held until save: the listing field wants a URL, and a
      // provider who picks a photo and then loses the app has lost nothing but the upload.
      const url = await uploadListingImage(file.dataUrl, file.filename);
      setImage(url);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success('Photo uploaded');
    } catch (err) {
      if (err instanceof PickCancelled) return;
      setError((err as Error).message);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      toast.error((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const completeRegistration = async () => {
    setError(null);
    setSaving(true);
    try {
      await completeProviderRegistration();
    } catch (err) {
      if (!(err instanceof PaymentCancelled)) setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    setError(null);
    if (!valid || saving || (!editing && !canPublishNewListing)) return;
    setSaving(true);
    try {
      let savedId = id as string;
      if (editing) {
        await updateListing(savedId, {
          title: title.trim(),
          description: description.trim(),
          location: location.trim(),
          price: priceValue,
          image: image || undefined,
        });
      } else {
        const created = await createListing({
          title: title.trim(),
          type,
          description: description.trim(),
          location: location.trim(),
          price: priceValue,
          image: image || undefined,
        });
        savedId = created.id;
      }

      // The listing is saved by now. A link that does not verify must not lose that, so it is
      // reported on its own and the editor reopens on the saved listing for another try — which,
      // for a new listing, also stops a retry from creating a second copy.
      if (mapsUrl.trim()) {
        try {
          await verifyListingLocation(savedId, mapsUrl.trim());
        } catch (err) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          toast.error(`${t('listingSavedMapsFailed')} ${(err as Error).message}`);
          router.replace(`/provider/listing-editor?id=${savedId}` as never);
          return;
        }
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/provider/listings');
    } catch (err) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (err instanceof ApiError && err.isAuth) {
        // 403 here almost always means the provider's ₹1 registration has not settled, so their
        // profile is still pending_payment and the server will not let them list anything.
        setError(t('listingNeedsActiveProvider'));
      } else {
        setError((err as Error).message);
      }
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

  return (
    <Screen>
      <ScreenHeader title={editing ? t('editListing') : t('addListing')} />
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Touch
            accessibilityRole="button"
            onPress={onPickPhoto}
            disabled={uploading || (!editing && !canPublishNewListing)}
          >
            <View>
              <Photo uri={image} label={t('addPhoto')} height={160} radius={radius.card} />
              <View style={styles.photoOverlay}>
                <Txt font="bodyBold" size={12} color={colors.cream}>
                  {uploading ? t('uploadingPhoto') : image ? t('changePhoto') : t('addPhoto')}
                </Txt>
              </View>
            </View>
          </Touch>

          {!editing ? (
            <>
              <Slab style={{ marginTop: 16 }}>{t('listingType')}</Slab>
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

          <Field label={t('fieldListingTitle')} value={title} onChange={setTitle} />
          <Field label={t('fieldLocation')} value={location} onChange={setLocation} />
          <Field label={t('fieldDescription')} value={description} onChange={setDescription} multiline />
          <Field
            label={type === 'homestay' ? t('fieldPriceHomestay') : t('fieldPrice')}
            value={price}
            onChange={setPrice}
            keyboard="numeric"
            trailing="₹"
          />

          <Slab style={{ marginTop: 16 }}>{t('verifyLocationTitle')}</Slab>
          {pin ? (
            <LocationCard
              latitude={pin.lat}
              longitude={pin.lng}
              label={location}
              verified={pin.verified}
              style={{ marginTop: 8 }}
            />
          ) : (
            <Txt size={12} color={colors.textFaint} style={{ marginTop: 6 }}>
              {t('verifyLocationNone')}
            </Txt>
          )}
          <Txt size={12} lineHeight={18} color={colors.textMuted} style={{ marginVertical: 8 }}>
            {t('verifyLocationHint')}
          </Txt>
          <Card style={styles.field}>
            <View style={{ flex: 1 }}>
              <Slab size={10}>{t('verifyLocationField')}</Slab>
              <TextInput
                value={mapsUrl}
                onChangeText={setMapsUrl}
                accessibilityLabel={t('verifyLocationField')}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                placeholder={t('verifyLocationPlaceholder')}
                placeholderTextColor={colors.textFaint}
                style={styles.input}
              />
            </View>
          </Card>

          {error ? (
            <Txt size={12.5} lineHeight={18} color={colors.danger} style={{ marginTop: 12 }}>
              {error}
            </Txt>
          ) : null}

          <View style={{ marginTop: 20 }}>
            {!editing && !registrationComplete ? (
              <>
                <Txt size={12.5} lineHeight={18} color={colors.textMuted} style={{ marginBottom: 10 }}>
                  {t('listingRegistrationGate')}
                </Txt>
                <PrimaryButton
                  label={saving ? t('savingListing') : t('listingRegistrationCta')}
                  onPress={completeRegistration}
                  disabled={saving}
                  haptic="success"
                />
              </>
            ) : !editing && !planLive ? (
              <>
                <Txt size={12.5} lineHeight={18} color={colors.textMuted} style={{ marginBottom: 10 }}>
                  {t('listingRenewalGate')}
                </Txt>
                <PrimaryButton label={t('renewPlan')} onPress={() => router.push('/profile')} />
              </>
            ) : !editing && !verificationComplete ? (
              <>
                <Txt size={12.5} lineHeight={18} color={colors.textMuted} style={{ marginBottom: 10 }}>
                  {t('listingVerificationGate')}
                </Txt>
                <PrimaryButton
                  label={t('listingVerificationCta')}
                  onPress={() => router.push('/provider/kyc')}
                />
              </>
            ) : (
              <PrimaryButton
                label={saving ? t('savingListing') : editing ? t('saveListing') : t('publishListing')}
                onPress={save}
                disabled={!valid || saving || uploading}
                haptic="success"
              />
            )}
          </View>
        </ScrollView>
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
  keyboard?: 'default' | 'numeric';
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
          multiline={multiline}
          numberOfLines={multiline ? 4 : 1}
          style={[styles.input, multiline && styles.inputMulti]}
        />
      </View>
      {trailing ? <Txt size={16}>{trailing}</Txt> : null}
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
  photoOverlay: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(23,33,27,0.78)',
    borderRadius: radius.chip,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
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
  inputMulti: { minHeight: 74, textAlignVertical: 'top' },
});
