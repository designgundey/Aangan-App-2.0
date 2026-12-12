import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Body, Screen } from '@/components';
import { formatTripDates } from '@/data/search';
import { useI18n } from '@/i18n';
import { useBooking, useStore } from '@/state/store';
import { AgText, Box, Button, Icon, useAg, useAgStyles, type Ag } from '@/ag';

/**
 * The screen after a traveller asks to book a driver, homestay or guide, as the website's
 * components/listing-detail/RequestSent.tsx (board: "Book > Waiting for approval > Call/WhatsApp"):
 * nothing is confirmed yet. The host accepting it confirms it (since 2026-11-30 there is no guest
 * step); if they say no or do not answer within 24 hours, the request closes.
 */
export default function RequestSent() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { syncBookings } = useStore();
  const booking = useBooking(id);

  // Pick up the host's answer whenever this screen is opened.
  useEffect(() => {
    void syncBookings().catch(() => {});
  }, [syncBookings]);

  // The moment the host answers, move on: accepted (which confirms it) or declined/expired (status
  // `cancelled`), both shown on the confirmation screen. A declined request used to keep saying
  // "Request sent", and a booking_declined notification opened it while the stored copy was pending.
  useEffect(() => {
    if (booking?.status === 'confirmed' || booking?.status === 'cancelled') router.replace(`/confirmed/${booking.id}`);
  }, [booking?.status, booking?.id, router]);

  const goTrips = () => router.replace('/trips' as never);

  if (!booking) {
    return (
      <Screen>
        <View style={styles.empty}>
          <AgText variant="small" style={{ textAlign: 'center' }}>{t('bkRequestTitle')}</AgText>
          <Button label={t('bkSeeTrips')} onPress={goTrips} style={{ marginTop: 16 }} />
        </View>
      </Screen>
    );
  }

  const dates = booking.checkIn ? formatTripDates(booking.checkIn, booking.checkOut) : '';

  return (
    <Screen>
      <Body bottomPad={32} contentContainerStyle={{ paddingTop: 30 }}>
        <Box testID="booking-request-sent" style={styles.done}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.dot, { backgroundColor: c.r }]}>
            <Icon name="check" size={28} color={c.onR} />
          </View>
          <AgText variant="pageTitle" accessibilityRole="header" style={{ textAlign: 'center' }}>{t('bkSent')}</AgText>
          <AgText variant="body" style={{ textAlign: 'center' }}>{t('bkRequestTitle')}</AgText>
          <AgText variant="small" style={{ textAlign: 'center' }}>{t('bkRequestBody', { title: booking.title })}</AgText>
          {dates ? <AgText variant="lead" style={{ textAlign: 'center' }}>{dates}</AgText> : null}
          <Button variant="primary" go label={t('bkSeeTrips')} onPress={goTrips} testID="request-go-trips" />
        </Box>
      </Body>
    </Screen>
  );
}

const makeStyles = (_: Ag) => StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  done: { alignItems: 'center', gap: 12, paddingVertical: 28 },
  dot: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});
