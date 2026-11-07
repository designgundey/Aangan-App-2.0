import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BookingFeeSheet, Card, PrimaryButton, Screen, SecondaryButton, Txt, useToast } from '@/components';
import { ApiError } from '@/api/client';
import * as apiEndpoints from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { useBooking, useStore } from '@/state/store';
import { payableAmount } from '@/lib/discount';
import { useNavClearance } from '@/components/useNavClearance';
import { colors, gutter, radius } from '@/theme';

/** 09 · BOOKING REQUEST SENT — waits for the provider to confirm. */
export default function RequestSent() {
  const navClear = useNavClearance();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { cancelBooking, syncBookings } = useStore();
  const toast = useToast();
  const booking = useBooking(id);
  // Board: once the host accepts, the guest confirms - free with the pass, else the ₹1 fee.
  const [feeFor, setFeeFor] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  // Pick up the host's answer whenever this screen is opened.
  useEffect(() => {
    void syncBookings().catch(() => {});
  }, [syncBookings]);

  const confirmAccepted = async () => {
    if (!booking || confirming) return;
    setConfirming(true);
    try {
      await apiEndpoints.checkoutBooking(booking.id);
      await syncBookings().catch(() => {});
      router.replace(`/confirmed/${booking.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.isFeeRequired) setFeeFor(booking.id);
      else toast.error((err as Error).message);
    } finally {
      setConfirming(false);
    }
  };

  // The moment the provider (or the demo timer) confirms, move on.
  useEffect(() => {
    if (booking?.status === 'confirmed') {
      router.replace(`/confirmed/${booking.id}`);
    }
  }, [booking?.status, booking?.id, router]);

  if (!booking) {
    return (
      <Screen>
        <View style={styles.empty}>
          <Txt size={14} color={colors.textMuted}>
            That request is no longer available.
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

  const sentAt = new Date(booking.createdAt).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  const accepted = booking.status === 'accepted';
  const steps = [
    {
      key: 'sent',
      dot: '✓',
      dotBg: colors.green,
      dotFg: colors.surface,
      title: t('stepSent'),
      meta: `Today, ${sentAt}`,
      lineStyle: 'solid' as const,
      titleColor: colors.text,
    },
    {
      key: 'confirm',
      dot: accepted ? '✓' : '2',
      dotBg: accepted ? colors.green : colors.lime,
      dotFg: accepted ? colors.surface : colors.limeInk,
      title: accepted ? t('stepHostAccepted') : t('stepHostConfirms'),
      meta: accepted ? t('stepHostAcceptedMeta') : t('stepHostConfirmsMeta'),
      lineStyle: accepted ? ('solid' as const) : ('dashed' as const),
      titleColor: colors.text,
    },
    {
      key: 'done',
      dot: '3',
      dotBg: colors.greenTint,
      dotFg: colors.textMuted,
      title: t('stepYouGet'),
      meta: t('stepYouGetMeta'),
      lineStyle: null,
      titleColor: colors.textFaint,
    },
  ];

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.icon}>
          <Txt size={28}>📨</Txt>
        </View>

        <Txt font="displayBlack" size={27} lineHeight={30} style={styles.title}>
          {accepted ? t('requestAcceptedTitle') : `${t('requestSentTitle')} ${booking.providerFirstName ?? ''}!`}
        </Txt>
        <Txt size={13.5} lineHeight={21} color={colors.textMuted} style={{ marginTop: 8 }}>
          {accepted ? t('requestAcceptedBody') : t('requestSentBody')}
        </Txt>

        <Card style={styles.summary}>
          <View style={styles.rowBetween}>
            <Txt font="bodyBold" size={14.5} style={{ flex: 1 }} numberOfLines={2}>
              {booking.title}
            </Txt>
            <Txt font="displayBold" size={14} color={colors.green}>
              ₹{payableAmount(booking.amount, booking.appliedDiscount).toLocaleString('en-IN')}
            </Txt>
          </View>
          <Txt size={12} color={colors.textMuted} style={{ marginTop: 3 }}>
            {booking.subtitle}
          </Txt>
        </Card>

        <View style={{ marginTop: 22 }}>
          {steps.map((s) => (
            <View key={s.key} style={styles.step}>
              <View style={styles.stepRail}>
                <View style={[styles.dot, { backgroundColor: s.dotBg }]}>
                  <Txt font="bodyBold" size={12} color={s.dotFg}>
                    {s.dot}
                  </Txt>
                </View>
                {s.lineStyle ? (
                  <View
                    style={[
                      styles.line,
                      s.lineStyle === 'dashed'
                        ? { borderColor: colors.borderStrong, borderStyle: 'dashed' }
                        : { borderColor: colors.green },
                    ]}
                  />
                ) : null}
              </View>
              <View style={styles.stepBody}>
                <Txt font="bodyBold" size={13.5} color={s.titleColor}>
                  {s.title}
                </Txt>
                <Txt size={11.5} color={colors.textFaint} style={{ marginTop: 2 }}>
                  {s.meta}
                </Txt>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {accepted ? (
        <View style={{ paddingHorizontal: 24, paddingTop: 4 }}>
          <PrimaryButton
            label={t('confirmBookingCta')}
            arrow
            onPress={confirmAccepted}
            disabled={confirming}
          />
        </View>
      ) : null}
      <View style={[styles.footer, { paddingBottom: navClear + 12 }]}>
        <SecondaryButton
          label={t('cancelRequest')}
          style={{ flex: 1 }}
          onPress={() => {
            // Only leave once the server has released it; a refusal stays on screen as a toast.
            cancelBooking(booking.id)
              .then(() => router.replace('/trips'))
              .catch((err: Error) => toast.error(err.message));
          }}
        />
        <SecondaryButton
          label={t('viewRequest')}
          style={{ flex: 1 }}
          onPress={() => router.replace('/trips')}
        />
      </View>
      <BookingFeeSheet
        bookingId={feeFor}
        onClose={() => setFeeFor(null)}
        onConfirmed={(b) => {
          setFeeFor(null);
          router.replace(`/confirmed/${b.id}`);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 30, paddingBottom: 16 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.greenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { marginTop: 16, letterSpacing: -0.5 },
  summary: { marginTop: 20, paddingHorizontal: 18, paddingVertical: 16 },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  step: { flexDirection: 'row', gap: 12 },
  stepRail: { alignItems: 'center', width: 26 },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, borderLeftWidth: 2, marginVertical: 2 },
  stepBody: { flex: 1, paddingBottom: 18 },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 24,
    paddingBottom: 30,
    paddingTop: 8,
  },
});
