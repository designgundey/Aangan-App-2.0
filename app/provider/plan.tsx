import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Screen, ScreenHeader, useToast } from '@/components';
import { AgText, FieldError } from '@/ag';
import { useI18n } from '@/i18n';
import { PaymentCancelled } from '@/payments/razorpay';
import { createListing, providerBookings, updateListing, uploadListingImage } from '@/api/endpoints';
import { clearOnboardingPhoto, getOnboardingPhoto } from '@/provider/onboardingPhoto';
import { clearOnboardingAreas } from '@/provider/onboardingAreas';
import { clearOnboardingLocationCheck, takeOnboardingLocationError } from '@/provider/onboardingLocation';
import { useStore } from '@/state/store';
import { HelpWhatsApp, useHostSignupInfo } from '@/provider/form/QuickFill';
import { HostPlanOffer, type StartMode } from '@/provider/form/HostPlanOffer';
import { ApiError } from '@/api/client';
import { gstDraftError, gstDraftFrom, gstPayload, type GstDraft } from '@/lib/gstin';

/**
 * P3 · PROVIDER YEARLY PLAN: the pricing card (2026-11-08), built from the website's Aangan 2.0 parts.
 * The website's sign-up has no such step any more (its wizard goes straight to the free start); the
 * app keeps it, with Pay later chosen first so the free start stays the default.
 * ₹499 a year for homestays, drivers and guides, ₹99 for cafes (per listing); pay later or pay now.
 */
export default function ProviderPlan() {
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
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
  // Pay later is the default, as on the pricing card.
  const [startMode, setStartMode] = useState<StartMode>('later');
  // Pay now's optional GST details (lib/gstin.ts), filled in from any saved on the business.
  const [gst, setGst] = useState<GstDraft>(() => gstDraftFrom(state.provider));
  const [gstTried, setGstTried] = useState(false);

  const { grace_bookings } = useHostSignupInfo();

  /**
   * `free` (Pay later) registers the business on the free start: live once the documents are
   * approved, no payment until the first bookings (server lib/hostGrace.ts). `pay` (Pay now)
   * registers it and settles the first listing's year now (₹499, or ₹99 for a cafe, plus GST). The row lands as `pending_payment` and only the settled payment (or the free
   * start) makes it `active`. Each year after costs the same.
   */
  const join = async (mode: 'free' | 'pay') => {
    setError(null);
    if (mode === 'pay' && gstDraftError(gst)) {
      setGstTried(true);
      return;
    }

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
        mode,
        ...(mode === 'pay' ? { gst: gstPayload(gst) } : {}),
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
      // The pickup areas went with the sign-up itself (store.tsx onboardProvider extras).
      clearOnboardingAreas();
      // The place check went with the sign-up too. One that failed does not block it: say so once,
      // and that the place can be verified on the listing's page.
      clearOnboardingLocationCheck();
      const locationNote = takeOnboardingLocationError();
      if (locationNote) toast.error(t('lvSignupNote', { reason: locationNote }));
      setMode('provider');
      router.replace('/(provider)/dashboard');
    } catch (err) {
      // Dismissing the checkout sheet is a decision, not a fault — say nothing.
      if (err instanceof ApiError && err.code === 'invalid_gstin') setGstTried(true);
      if (!(err instanceof PaymentCancelled)) setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <HostPlanOffer
          type={state.provider?.role}
          mode={startMode}
          onMode={setStartMode}
          graceBookings={grace_bookings}
          onStart={() => {
            if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            void join(startMode === 'now' ? 'pay' : 'free');
          }}
          busy={busy}
          gst={gst}
          onGst={setGst}
          gstTried={gstTried}
        />
        {error ? (
          <View style={{ marginTop: 12 }}>
            <FieldError testID="plan-error">{error}</FieldError>
          </View>
        ) : null}
        <AgText variant="hint" style={{ marginTop: 14, textAlign: 'center' }}>
          {t('planFooter')}
        </AgText>
        <HelpWhatsApp type={state.provider?.role} name={state.user.name} phone={state.user.phone} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40 },
});
