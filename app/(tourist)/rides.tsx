import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Alert, Linking, Platform, StyleSheet, View } from 'react-native';

import {
  Body,
  Card,
  Monogram,
  Screen,
  SecondaryButton,
  Slab,
  Touch,
  Txt,
} from '@/components';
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
  const drivers = live ? listingsToDrivers(items) : DRIVERS;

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

        <View style={styles.modeRow}>
          <View style={styles.modeActive}>
            <Txt font="bodyBold" size={12.5} color={colors.cream} center>
              {t('sharedJeep')} ₹{sharedFare.toLocaleString('en-IN')}
            </Txt>
          </View>
          <SecondaryButton
            label={`${t('reserveCab')} ₹${cabFare.toLocaleString('en-IN')}`}
            style={{ flex: 1 }}
          />
        </View>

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

function DriverCard({ driver }: { driver: Driver }) {
  const router = useRouter();
  const { t } = useI18n();
  const { state, requestBooking } = useStore();

  const request = () => {
    if (!state.hasPass) {
      router.push('/pass');
      return;
    }
    const booking = requestBooking({
      type: 'ride',
      subjectId: driver.id,
      title: `Shared jeep · NJP → Darjeeling`,
      subtitle: [
        driver.departs ? `Sat 12 Apr, ${driver.departs}` : 'Sat 12 Apr',
        driver.name,
        '2 seats',
        `₹${driver.fare * 2}`,
      ].join(' · '),
      providerName: driver.name,
      providerFirstName: driver.name.split(' ')[0],
      amount: driver.fare * 2,
      guests: 2,
      dates: driver.departs ? `Sat 12 Apr · ${driver.departs}` : 'Sat 12 Apr',
    });
    router.push(`/request-sent/${booking.id}`);
  };

  const call = () => {
    const url = 'tel:+919883241067';
    if (Platform.OS === 'web') {
      Alert.alert('Call', `Would dial ${driver.name}`);
      return;
    }
    void Linking.openURL(url).catch(() =>
      Alert.alert('Call', `Could not start a call to ${driver.name}`)
    );
  };

  return (
    <Card style={styles.driverCard}>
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

      <View style={styles.driverActions}>
        <Touch accessibilityRole="button" onPress={request} style={styles.driverPrimary}>
          <Txt font="bodyBold" size={12} color={colors.cream} center>
            {t('ctaBook')}
          </Txt>
        </Touch>
        <SecondaryButton
          label={t('call')}
          onPress={call}
          style={{ width: 80, paddingVertical: 9 }}
          size={12}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: gutter, paddingTop: 12 },
  routeCard: { marginTop: 12, padding: 6 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  routeRowTop: { borderBottomWidth: 1, borderBottomColor: colors.border },
  modeRow: { flexDirection: 'row', gap: 9, marginTop: 11 },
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
