import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';

import {
  CancelBookingSheet,
  FareSummary,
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
import { useI18n } from '@/i18n';
import { useBooking, useStore } from '@/state/store';
import { colors, radius, readingMax } from '@/theme';

/** 11 · TOURIST GETS CONFIRMATION */
export default function Confirmed() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { state } = useStore();
  const booking = useBooking(id);
  const firstName = state.user.name.split(' ')[0];
  const [cancelOpen, setCancelOpen] = useState(false);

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
    : 17;

  const call = () => {
    if (Platform.OS === 'web') {
      Alert.alert(t('call'), `Would dial ${booking.providerName}`);
      return;
    }
    void Linking.openURL('tel:+919883241067').catch(() =>
      Alert.alert(t('call'), `Could not start a call to ${booking.providerName}`)
    );
  };

  const directions = () => {
    const query = encodeURIComponent(`${booking.title}, Darjeeling`);
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?q=${query}`
        : `geo:0,0?q=${query}`;
    void Linking.openURL(url).catch(() =>
      void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`)
    );
  };

  const cancelled = booking.status === 'cancelled';

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Tag
          label={
            cancelled
              ? t('statusCancelled')
              : booking.confirmedAt === booking.createdAt
                ? `${t('instantlyConfirmed')} ⚡`
                : `${t('confirmedIn')} ${minutes} ${t('minutes')} ⚡`
          }
          background={cancelled ? colors.danger : colors.green}
          color={colors.cream}
        />

        <Txt font="displayBlack" size={30} lineHeight={33} style={styles.title}>
          {cancelled ? t('cancelledTitle') : `${t('confirmedTitle')}, ${firstName}! 🏔`}
        </Txt>
        <Txt size={13.5} color={colors.textMuted} style={{ marginTop: 8 }}>
          {cancelled ? t('cancelledBody') : t('confirmedBody')}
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
              ₹{booking.amount.toLocaleString('en-IN')}{' '}
              <Txt font="bodyMedium" size={11} color={colors.textOnDarkMuted}>
                {t('payAtStayShort')}
              </Txt>
            </Txt>
          </View>
        </View>

        <View style={styles.actions}>
          <SecondaryButton
            label={`📞 ${t('call')} ${booking.providerFirstName}`}
            style={{ flex: 1 }}
            onPress={call}
          />
          <SecondaryButton
            label={`🧭 ${t('directions')}`}
            style={{ flex: 1 }}
            onPress={directions}
          />
        </View>

        {booking.fare ? (
          <View style={{ marginTop: 18 }}>
            <FareSummary fare={booking.fare} payMode="atStay" hasPass={state.hasPass} />
          </View>
        ) : null}

        {cancelled ? (
          <View style={styles.cancelledNote}>
            <Txt font="bodyBold" size={13} color={colors.danger}>
              {t('statusCancelled')}
            </Txt>
            <Txt size={12.5} color={colors.textBody} style={{ marginTop: 3 }}>
              {t('refundedAmount', { amount: inr(booking.refundAmount ?? 0) })}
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

      <View style={styles.footer}>
        <PrimaryButton label={t('planRest')} onPress={() => router.replace('/(tourist)/home')} />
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
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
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
  cancelLink: { marginTop: 16, paddingVertical: 10 },
  cancelledNote: {
    marginTop: 18,
    backgroundColor: colors.orangeSoft,
    borderRadius: radius.cardSm,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
});
