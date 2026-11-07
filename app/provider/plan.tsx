import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chip, PassCard, PriceBreakup, PrimaryButton, Screen, ScreenHeader, Tag, Txt } from '@/components';
import { rupees, usePrice } from '@/lib/prices';
import { useI18n } from '@/i18n';
import { PaymentCancelled } from '@/payments/razorpay';
import { createListing, providerBookings, updateListing, uploadListingImage } from '@/api/endpoints';
import { clearOnboardingPhoto, getOnboardingPhoto } from '@/provider/onboardingPhoto';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

/** P3 · PROVIDER YEARLY PLAN */
export default function ProviderPlan() {
  const router = useRouter();
  const { t } = useI18n();
  const { state, activatePlan, setMode, registerProvider, usingApi } = useStore();
  const { description, price, vehicle, plate, lat, lng } = useLocalSearchParams<{
    description?: string;
    price?: string;
    lat?: string;
    lng?: string;
    vehicle?: string;
    plate?: string;
  }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const perks = [t('planPerk1'), t('planPerk2'), t('planPerk3'), t('planPerk4')];
  const kinds = [
    `🏠 ${t('roleHomestay').split(' /')[0]}`,
    `🚕 ${t('roleDriver').split(' /')[0]}`,
    `☕ ${t('roleCafe').split(' /')[0]}`,
    `🌿 ${t('roleGuide').split(' /')[0]}`,
  ];

  /**
   * Registers the business and settles the ₹499 first year. Both matter: the row lands as
   * `pending_payment` and only the settled payment makes it `active`, which is what puts the
   * listing on the website and exempts the owner from the pass. Each year after costs ₹999.
   */
  const join = async () => {
    setError(null);

    if (!usingApi) {
      // Demo path — no server to register against.
      activatePlan();
      setMode('provider');
      router.replace('/(provider)/dashboard');
      return;
    }

    if (!state.signedIn) {
      router.push('/(onboarding)/login?next=%2Fprovider%2Fplan');
      return;
    }

    const profile = state.provider;
    if (!profile) {
      router.replace('/provider/join');
      return;
    }

    setBusy(true);
    try {
      await registerProvider({
        role: profile.role,
        businessName: profile.businessName,
        location: profile.location,
        upi: profile.upi,
        description: (description as string) || profile.businessName,
        contactPhone: state.user.phone,
        priceFrom: Number(price) > 0 ? Number(price) : undefined,
        // The pin picked on the setup screen, so the listing is on the map from the start.
        latitude: Number.isFinite(Number(lat)) && lat ? Number(lat) : undefined,
        longitude: Number.isFinite(Number(lng)) && lng ? Number(lng) : undefined,
        // Only a driver reaches here with these; the server drops them for anyone else.
        vehicle: vehicle || undefined,
        vehicleNumber: plate || undefined,
      });
      // Publishing is permitted only after payment settlement, so retain the selected setup
      // photo until now and make it part of the provider's first real listing.
      const selectedPhoto = getOnboardingPhoto();
      if (selectedPhoto) {
        // The host has paid and is active by now. A photo that fails to upload must not strand
        // them on this screen with an error about a payment that already succeeded — they can add
        // the photo from the listing editor, so the dashboard comes first.
        try {
          const image = await uploadListingImage(selectedPhoto.dataUrl, selectedPhoto.filename);
          // Settling the payment already published a listing from the profile, so put the photo on
          // that one. Creating another would leave the host with a duplicate and a photo-less twin.
          const existing = (await providerBookings()).listings?.[0];
          if (existing?.id) {
            await updateListing(existing.id, { image });
          } else {
            await createListing({
              title: profile.businessName,
              type: profile.role,
              description: (description as string) || profile.businessName,
              location: profile.location,
              price: Number(price) > 0 ? Number(price) : undefined,
              image,
            });
          }
          clearOnboardingPhoto();
        } catch {
          /* kept in memory; the listing editor is where it gets added */
        }
      }
      setMode('provider');
      router.replace('/(provider)/dashboard');
    } catch (err) {
      // Dismissing the checkout sheet is a decision, not a fault — say nothing.
      if (!(err instanceof PaymentCancelled)) setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const firstYear = usePrice('provider_registration');

  return (
    <Screen tone="ink">
      <ScreenHeader tone="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Tag label={t('planTag')} />

        <Txt font="displayBlack" size={32} lineHeight={35} color={colors.cream} style={styles.title}>
          {t('planTitle')}
        </Txt>

        <View style={{ marginTop: 20 }}>
          <PassCard
            status="inactive"
            name={state.provider?.businessName ?? ''}
            memberId={state.provider?.id}
            kindLabel={t('hostCardKind')}
            holderLabel={t('hostCardHolder')}
            validityLabel={t('planPriceFirstUnit')}
            badgeLabel={t('planPriceFirst')}
          />
        </View>

        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Txt font="displayBold" size={15} color={colors.cream}>
              {t('planName')}
            </Txt>
            <View style={{ alignItems: 'flex-end' }}>
              <Txt
                font="bodySemi"
                size={13}
                color={colors.textOnDarkFaint}
                style={{ textDecorationLine: 'line-through' }}
                accessibilityLabel={`${t('planPriceWas')}, now ${t('planPriceFirst')}`}
              >
                {t('planPriceWas')}
              </Txt>
              <Txt font="displayBlack" size={28} color={colors.lime}>
                {t('planPriceFirst')}
                <Txt font="bodySemi" size={12} color={colors.textOnDarkMuted}>
                  {' '}
                  {t('planPriceFirstUnit')}
                </Txt>
              </Txt>
              <Txt font="bodySemi" size={12} color={colors.textOnDarkFaint}>
                {t('planPriceThen')}
              </Txt>
            </View>
          </View>

          <View style={styles.perks}>
            {perks.map((p) => (
              <Txt key={p} size={13} color={colors.textOnDarkSoft}>
                ✓ {p}
              </Txt>
            ))}
          </View>
          <PriceBreakup breakup={firstYear} label={t('priceHostFirstYear')} wasBase={99_900} tone="dark" style={{ marginTop: 16 }} />
        </View>

        <View style={styles.chips}>
          {kinds.map((k) => (
            <Chip
              key={k}
              label={k}
              background={colors.onDarkFillStrong}
              color={colors.textOnDarkSoft}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {error ? (
          <Txt size={12.5} lineHeight={18} color={colors.orange} center style={{ marginBottom: 10 }}>
            {error}
          </Txt>
        ) : null}
        <PrimaryButton
          label={busy ? t('planJoining') : t('planCta', { total: rupees(firstYear.total) })}
          haptic="success"
          disabled={busy}
          onPress={join}
        />
        <Txt size={12} color={colors.textOnDarkFaint} center style={{ marginTop: 10 }}>
          {t('planFooter')}
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 26, paddingTop: 16, paddingBottom: 16 },
  title: { marginTop: 14, letterSpacing: -0.7 },
  card: {
    marginTop: 20,
    backgroundColor: colors.greenDeep,
    borderWidth: 1,
    borderColor: colors.limeGlow,
    borderRadius: radius.hero,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  perks: { gap: 9, marginTop: 14 },
  chips: { flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' },
  footer: { paddingHorizontal: 26, paddingBottom: 34, paddingTop: 8 },
});
