import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  CancelBookingSheet,
  ContactActions,
  Placeholder,
  PrimaryButton,
  Screen,
  SecondaryButton,
  Slab,
  Tag,
  Touch,
  Txt,
} from '@/components';
import { inr } from '@/data/search';
import { useListingContact } from '@/data/useListingContact';
import { useI18n } from '@/i18n';
import { payableAmount } from '@/lib/discount';
import { useBooking, useStore } from '@/state/store';
import { useNavClearance } from '@/components/useNavClearance';
import { colors, radius, readingMax, touch } from '@/theme';

/** 11 · TOURIST GETS CONFIRMATION */
export default function Confirmed() {
  const navClear = useNavClearance();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { state } = useStore();
  const booking = useBooking(id);
  const firstName = state.user.name.split(' ')[0];
  const [cancelOpen, setCancelOpen] = useState(false);
  // Above the early return, because hooks cannot run conditionally. Seeded from what the
  // booking already carries and re-resolved from the listing when it carries nothing — which
  // is the case for any booking restored from the server.
  const contact = useListingContact(booking?.status === 'confirmed' ? booking.subjectId : undefined, {
    phone: booking?.providerPhone,
    latitude: booking?.latitude,
    longitude: booking?.longitude,
  });

  if (!booking) {
    return (
      <Screen>
        <View style={styles.empty}>
          <Txt size={14} color={colors.textMuted}>
            That booking is no longer available.
          </Txt>
          <SecondaryButton
            label={t('navHome')}
            onPress={() => router.replace('/(tourist)/home')}
            style={{ marginTop: 16, paddingHorizontal: 30 }}
          />
        </View>
      </Screen>
    );
  }

  const minutes = booking.confirmedAt
    ? Math.max(1, Math.round((booking.confirmedAt - booking.createdAt) / 60_000))
    : null;

  const cancelled = booking.status === 'cancelled';
  /**
   * A driver is not a host and a ride is not a stay. This screen is the terminal step of the
   * Rides tab as much as the Stays one, and it used to tell everyone who booked a taxi that
   * their *stay* was confirmed, under a YOUR HOST heading, with the fare labelled "pay at stay".
   */
  const isRide = booking.listingType === 'driver';

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Tag
          label={
            cancelled
              ? t('statusCancelled')
              : minutes === null
                ? t('statusConfirmed')
                : booking.confirmedAt! - booking.createdAt < 60_000
                  ? `${t('instantlyConfirmed')} ⚡`
                  : `${t('confirmedIn')} ${minutes} ${t('minutes')} ⚡`
          }
          background={cancelled ? colors.danger : colors.green}
          color={colors.cream}
        />

        <Txt font="displayBlack" size={30} lineHeight={33} style={styles.title}>
          {cancelled
            ? t('cancelledTitle')
            : `${isRide ? t('confirmedTitleRide') : t('confirmedTitle')}${firstName ? `, ${firstName}` : ''}! 🏔`}
        </Txt>
        <Txt size={13.5} color={colors.textMuted} style={{ marginTop: 8 }}>
          {cancelled
            ? t('cancelledBody')
            : isRide
              ? t('confirmedBodyRide')
              : t('confirmedBody')}
        </Txt>

        <View style={styles.ticket}>
          <View style={styles.ticketTop}>
            <View style={{ flex: 1 }}>
              <Txt font="displayBold" size={16} color={colors.cream}>
                {booking.title}
              </Txt>
              <Txt size={12} color={colors.textOnDarkMuted} style={{ marginTop: 3 }}>
                {booking.subtitle}
              </Txt>
            </View>
            <Placeholder label="QR" width={56} height={56} radius={12} />
          </View>

          <View style={styles.ticketDivider} />

          <View style={styles.ticketBottom}>
            <Slab color={colors.sage} letterSpacing={1.1}>
              {t('code')} · {booking.code}
            </Slab>
            <Txt font="displayBlack" size={18} color={colors.lime}>
              ₹{payableAmount(booking.amount, booking.appliedDiscount).toLocaleString('en-IN')}{' '}
              <Txt font="bodyMedium" size={11} color={colors.textOnDarkMuted}>
                {isRide ? t('payDriverShort') : t('payAtStayShort')}
              </Txt>
            </Txt>
          </View>
        </View>

        {/*
          The point of the whole transaction. A confirmed booking is an introduction, so the
          host's real number — not a placeholder — is the first thing under the ticket.
        */}
        {!cancelled ? (
          <View style={styles.actions}>
            <Slab size={10} style={{ marginBottom: 9 }}>
              {isRide ? t('yourDriver') : t('yourHost')}
            </Slab>
            <ContactActions
              phone={contact.phone}
              subject={booking.title}
              bookingId={booking.id}
              place={{
                latitude: contact.latitude,
                longitude: contact.longitude,
                label: `${booking.title}, ${booking.subtitle}`,
              }}
            />
          </View>
        ) : null}

        {cancelled ? (
          <View style={styles.cancelledNote}>
            <Txt font="bodyBold" size={13} color={colors.danger}>
              {t('statusCancelled')}
            </Txt>
            <Txt size={12.5} color={colors.textBody} style={{ marginTop: 3 }}>
              {isRide ? t('cancelledDriverTold') : t('cancelledHostTold')}
            </Txt>
          </View>
        ) : (
          <>
            <View style={styles.upsell}>
              <Txt font="bodyBold" size={13} color={colors.green}>
                {t('makeItATrip')}
              </Txt>
              <Txt size={12.5} lineHeight={19} color={colors.textBody} style={{ marginTop: 4 }}>
                {t('makeItATripBody')}
              </Txt>
            </View>

            <Touch
              accessibilityRole="button"
              accessibilityLabel={t('cancelBooking')}
              onPress={() => setCancelOpen(true)}
              style={styles.cancelLink}
            >
              <Txt font="bodySemi" size={12.5} color={colors.danger} center>
                {t('cancelBooking')}
              </Txt>
            </Touch>
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: navClear + 12 }]}>
        <PrimaryButton
          label={t('planRest')}
          onPress={() => {
            // A confirmed stay carries everything the planner needs. A ride has no dates to plan
            // around, so it goes home as before.
            if (booking.type === 'stay' && booking.checkIn && booking.checkOut) {
              const q = new URLSearchParams({
                stay: booking.subjectId,
                in: booking.checkIn.slice(0, 10),
                out: booking.checkOut.slice(0, 10),
                adults: String(booking.guests ?? 2),
              });
              router.replace(`/plan?${q.toString()}` as never);
            } else {
              router.replace('/(tourist)/home');
            }
          }}
        />
      </View>

      <CancelBookingSheet
        booking={booking}
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 30,
    paddingBottom: 16,
    width: '100%',
    maxWidth: readingMax,
    alignSelf: 'center',
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  title: { marginTop: 14, letterSpacing: -0.6 },
  ticket: {
    marginTop: 20,
    backgroundColor: colors.ink,
    borderRadius: radius.hero,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  ticketTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  ticketDivider: {
    marginTop: 14,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderTopColor: 'rgba(244,241,231,0.25)',
    paddingTop: 12,
  },
  ticketBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  actions: { marginTop: 20 },
  upsell: {
    marginTop: 18,
    backgroundColor: colors.greenTint,
    borderRadius: radius.cardSm,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 30,
    paddingTop: 8,
    width: '100%',
    maxWidth: readingMax,
    alignSelf: 'center',
  },
  cancelLink: { marginTop: 16, paddingVertical: 10, minHeight: touch, justifyContent: 'center' },
  cancelledNote: {
    marginTop: 18,
    backgroundColor: colors.orangeSoft,
    borderRadius: radius.cardSm,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
});
