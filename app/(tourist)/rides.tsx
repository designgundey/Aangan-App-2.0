import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import {
  Body,
  Card,
  ContactActions,
  Monogram,
  Screen,
  Sheet,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { ApiError, isApiEnabled } from '@/api/client';
import { PaymentCancelled } from '@/payments/razorpay';
import { listingsToDrivers } from '@/api/adapt';
import { DRIVERS, type Driver } from '@/data/content';
import { useListings } from '@/data/useListings';
import { useRouteEstimate } from '@/data/useRouteEstimate';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, gutter, radius } from '@/theme';

/**
 * The route this screen quotes. These strings are hub names the backend's estimator recognises —
 * it normalises them, and falls back to a default band for a pair it does not know.
 */
const FROM_HUB = 'NJP Railway Station';
const TO_HUB = 'Darjeeling Town (Chowk Bazaar / Clubside)';

/** 04 · RIDES & LOCAL DRIVERS */
export default function RidesScreen() {
  const { t } = useI18n();
  // Live `driver` listings when a backend is configured; the bundled jeeps otherwise.
  const { items, loading, error, live } = useListings('driver');
  // Seed content is for the no-server demo only. A *failed* fetch against a configured
  // server must show nothing and say so — not fixtures a tester will file bugs against.
  const drivers = isApiEnabled() ? listingsToDrivers(items) : DRIVERS;

  /**
   * Fare bands for the route shown above the driver list. The backend owns the distance,
   * duration and the hatchback/SUV split — the same numbers the website quotes — so the two
   * cannot drift apart the way two hardcoded prices would.
   */
  const { estimate } = useRouteEstimate(FROM_HUB, TO_HUB);
  const sharedFare = estimate ? estimate.minFare : 300;
  const cabFare = estimate ? estimate.suvFare : 2500;

  return (
    <Screen>
      <View style={styles.header}>
        <Txt font="displayBlack" size={24} style={{ letterSpacing: -0.5 }}>
          {t('ridesTitle')} 🚕
        </Txt>

        <Card style={styles.routeCard}>
          <View style={[styles.routeRow, styles.routeRowTop]}>
            <Txt size={13.5} color={colors.green}>
              ●
            </Txt>
            <Txt font="bodySemi" size={13.5}>
              {FROM_HUB}
            </Txt>
          </View>
          <View style={styles.routeRow}>
            <Txt size={13.5} color={colors.orange}>
              ▼
            </Txt>
            <Txt font="bodySemi" size={13.5}>
              {TO_HUB}
            </Txt>
          </View>
        </Card>

        {/*
          Both bands are what the backend's estimator says this route costs — information a
          traveller uses when they talk to a driver, not something the platform sells. There is
          no "reserve a cab" product: 1 Darjeeling introduces, the driver quotes and is paid
          directly. The old button here offered a reservation nothing could fulfil.
        */}
        <View style={styles.modeRow}>
          <View style={styles.fareBand}>
            <Slab size={9.5} color={colors.textMono}>
              {t('sharedJeep')}
            </Slab>
            <Txt font="displayBold" size={15} style={{ marginTop: 2 }}>
              ₹{sharedFare.toLocaleString('en-IN')}
            </Txt>
          </View>
          <View style={styles.fareBand}>
            <Slab size={9.5} color={colors.textMono}>
              {t('privateCab')}
            </Slab>
            <Txt font="displayBold" size={15} style={{ marginTop: 2 }}>
              ₹{cabFare.toLocaleString('en-IN')}
            </Txt>
          </View>
        </View>
        <Txt size={11} color={colors.textFaint} style={{ marginTop: 7 }}>
          {t('fareBandNote')}
        </Txt>

        {estimate && estimate.distanceKm > 0 ? (
          <Txt size={11.5} color={colors.textFaint} style={{ marginTop: 8 }}>
            {estimate.distanceKm} km · {estimate.durationHours} hr · {estimate.routeNote}
          </Txt>
        ) : null}
      </View>

      <Slab style={styles.sectionLabel} letterSpacing={0.9}>
        {t('verifiedDrivers')}
      </Slab>

      <Body bottomPad={20} contentContainerStyle={{ gap: 11 }}>
        {loading && drivers.length === 0 ? (
          <ActivityIndicator color={colors.green} style={{ marginTop: 18 }} />
        ) : null}

        {error && drivers.length === 0 ? (
          <Txt size={12.5} color={colors.textMuted} center style={{ marginTop: 18 }}>
            {t('driversUnavailable')}
          </Txt>
        ) : null}

        {drivers.map((d) => (
          <DriverCard key={d.id} driver={d} />
        ))}

        <View style={styles.dayTour}>
          <Txt size={12} lineHeight={18} color={colors.green}>
            <Txt font="bodyBold" size={12} color={colors.green}>
              {t('dayTour')}
            </Txt>{' '}
            {t('dayTourBody')}{' '}
            <Txt size={12} color={colors.green} style={styles.underline}>
              {t('seePackages')}
            </Txt>
          </Txt>
        </View>
      </Body>
    </Screen>
  );
}

/**
 * One driver.
 *
 * A driver is not booked the way a room is: the website's call to action is "Talk to driver",
 * and what the platform sells is the introduction. So this card creates the booking the ₹1
 * convenience fee is charged against and then hands over the driver's own number — it does not
 * reserve seats, quote a fare for a journey, or invent a departure date, none of which the
 * backend models or the business does.
 */
function DriverCard({ driver }: { driver: Driver }) {
  const router = useRouter();
  const { t } = useI18n();
  const { state, bookViaApi, usingApi } = useStore();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Opened once there is a booking to attach the introduction to. */
  const [contactOpen, setContactOpen] = useState(false);

  const talk = async () => {
    setError(null);
    if (busy) return;

    // Browsing is free; reaching a provider is what the pass and the fee unlock.
    if (!state.hasPass) {
      router.push('/pass');
      return;
    }
    if (usingApi && !state.signedIn) {
      router.push('/(onboarding)/login?next=%2F(tourist)%2Frides');
      return;
    }

    // Without a backend there is nothing to charge and nothing to record, so the demo simply
    // shows the contact sheet.
    if (!usingApi) {
      setContactOpen(true);
      return;
    }

    setBusy(true);
    try {
      const booking = await bookViaApi({
        type: 'ride',
        subjectId: driver.id,
        title: driver.name,
        subtitle: `${driver.vehicle} · ${FROM_HUB} → ${TO_HUB}`,
        providerName: driver.name,
        providerFirstName: driver.name.split(' ')[0],
        amount: driver.fare,
        guests: 1,
        listingType: 'driver',
        instant: true,
        providerPhone: driver.providerPhone ?? null,
      });
      router.push(`/confirmed/${booking.id}`);
    } catch (err) {
      if (err instanceof PaymentCancelled) setError(t('paymentCancelled'));
      else if (err instanceof ApiError && err.isSupportRequired) router.push('/pass');
      else if (err instanceof ApiError && err.isAuth) {
        router.push('/(onboarding)/login?next=%2F(tourist)%2Frides');
      } else setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.driverCard}>
      {/* The card body opens the driver's own page; the button below still does the thing. */}
      <Touch
        accessibilityRole="button"
        accessibilityLabel={driver.name}
        haptic="light"
        disabled={!usingApi}
        onPress={() => router.push(`/listing/${driver.id}` as never)}
      >
      <View style={styles.driverTop}>
        <Monogram
          letter={driver.monogram}
          size={42}
          corner={14}
          fontSize={15}
          background={driver.monogramColor}
          color={driver.monogramColor === colors.green ? colors.cream : '#FFFFFF'}
        />
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={14}>
            {driver.name} · {driver.vehicle}
          </Txt>
          <Txt size={11.5} color={colors.textFaint} style={{ marginTop: 1 }}>
            {[
              driver.providerVerified ? t('verified') : null,
              driver.departs,
              driver.seatsLeft != null ? `${driver.seatsLeft} ${t('seatsLeft')}` : null,
              driver.rating ? `★ ${driver.rating}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Txt>
        </View>
        <Txt font="displayBlack" size={15} color={colors.green}>
          ₹{driver.fare}
        </Txt>
      </View>
      </Touch>

      <View style={styles.driverActions}>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={t('talkToDriver')}
          disabled={busy}
          onPress={() => void talk()}
          style={styles.driverPrimary}
        >
          <Txt font="bodyBold" size={12} color={colors.cream} center>
            {busy ? t('booking') : t('talkToDriver')}
          </Txt>
        </Touch>
      </View>

      {error ? (
        <Txt size={11.5} color={colors.danger} style={{ marginTop: 8 }}>
          {error}
        </Txt>
      ) : null}

      <Sheet visible={contactOpen} onClose={() => setContactOpen(false)} title={driver.name}>
        <ContactActions
          phone={driver.providerPhone}
          subject={`${driver.name} · ${driver.vehicle}`}
          // A driver has no premises to walk to; the introduction is the whole thing.
          showDirections={false}
        />
      </Sheet>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: gutter, paddingTop: 12 },
  routeCard: { marginTop: 12, padding: 6 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  routeRowTop: { borderBottomWidth: 1, borderBottomColor: colors.border },
  modeRow: { flexDirection: 'row', gap: 9, marginTop: 11 },
  fareBand: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.cardXs,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  modeActive: {
    flex: 1,
    backgroundColor: colors.ink,
    borderRadius: radius.chip,
    paddingVertical: 11,
    justifyContent: 'center',
  },
  sectionLabel: { paddingHorizontal: gutter, paddingTop: 16, paddingBottom: 8 },
  driverCard: { paddingHorizontal: 15, paddingVertical: 13 },
  driverTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  driverActions: { flexDirection: 'row', gap: 8, marginTop: 11 },
  driverPrimary: {
    flex: 1,
    backgroundColor: colors.green,
    borderRadius: radius.chip,
    paddingVertical: 9,
    justifyContent: 'center',
  },
  dayTour: {
    backgroundColor: colors.greenTint,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.sage,
    borderRadius: radius.cardSm,
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
  underline: { textDecorationLine: 'underline' },
});
