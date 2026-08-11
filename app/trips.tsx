import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Badge,
  Body,
  CancelBookingSheet,
  Card,
  FilterPill,
  Screen,
  ScreenHeader,
  Touch,
  Txt,
} from '@/components';
import { inr } from '@/data/search';
import { useI18n } from '@/i18n';
import { useStore, type Booking } from '@/state/store';
import { colors, gutter, radius } from '@/theme';

/** 12 · MY TRIPS */
export default function TripsScreen() {
  const { t } = useI18n();
  const { state } = useStore();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');

  const upcoming = state.bookings.filter(
    (b) => b.status === 'confirmed' || b.status === 'pending' || b.status === 'ticket'
  );
  const past = state.bookings.filter(
    (b) => b.status === 'declined' || b.status === 'cancelled'
  );
  const list = tab === 'upcoming' ? upcoming : past;

  return (
    <Screen>
      <ScreenHeader />
      <View style={styles.header}>
        <Txt font="displayBlack" size={24} style={{ letterSpacing: -0.5 }}>
          {t('tripsTitle')}
        </Txt>
        <View style={styles.tabs}>
          <FilterPill
            label={t('tabUpcoming')}
            active={tab === 'upcoming'}
            onPress={() => setTab('upcoming')}
          />
          <FilterPill label={t('tabPast')} active={tab === 'past'} onPress={() => setTab('past')} />
        </View>
      </View>

      <Body bottomPad={30} contentContainerStyle={{ gap: 12, paddingTop: 14 }}>
        {list.length === 0 ? (
          <Txt size={13} color={colors.textMuted} center style={{ paddingVertical: 40 }}>
            {t('tripsEmpty')}
          </Txt>
        ) : (
          list.map((b) => <TripCard key={b.id} booking={b} />)
        )}

        {tab === 'upcoming' && list.length > 0 ? (
          <Txt font="bodySemi" size={12} color={colors.green} center style={{ paddingVertical: 4 }}>
            {t('addDeal')}
          </Txt>
        ) : null}
      </Body>
    </Screen>
  );
}

function TripCard({ booking }: { booking: Booking }) {
  const router = useRouter();
  const { t } = useI18n();
  const [cancelOpen, setCancelOpen] = useState(false);

  if (booking.status === 'confirmed') {
    return (
      <>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={booking.title}
          onPress={() => router.push(`/confirmed/${booking.id}`)}
        >
          <View style={styles.darkCard}>
            <View style={styles.rowBetween}>
              <Badge label={t('statusConfirmed')} background={colors.lime} color={colors.limeInk} />
              <Txt mono size={10.5} color={colors.sage}>
                {booking.code}
              </Txt>
            </View>
            <Txt font="displayBold" size={16} color={colors.cream} style={{ marginTop: 9 }}>
              {booking.title}
            </Txt>
            <Txt size={12} color={colors.textOnDarkMuted} style={{ marginTop: 2 }}>
              {booking.subtitle} · {inr(booking.amount)} {t('payAtStayShort')}
            </Txt>
            <View style={styles.darkActions}>
              <View style={styles.darkBtn}>
                <Txt font="bodySemi" size={11.5} color={colors.cream} center>
                  {t('callHost')}
                </Txt>
              </View>
              <View style={styles.darkBtn}>
                <Txt font="bodySemi" size={11.5} color={colors.cream} center>
                  🧭 {t('directions')}
                </Txt>
              </View>
            </View>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={t('cancelBooking')}
              onPress={() => setCancelOpen(true)}
              style={styles.cancelLink}
            >
              <Txt font="bodySemi" size={11.5} color={colors.textOnDarkMuted} center>
                {t('cancelBooking')}
              </Txt>
            </Touch>
          </View>
        </Touch>

        <CancelBookingSheet
          booking={booking}
          visible={cancelOpen}
          onClose={() => setCancelOpen(false)}
        />
      </>
    );
  }

  if (booking.status === 'pending') {
    const sentAt = new Date(booking.createdAt).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
    return (
      <Touch
        accessibilityRole="button"
        accessibilityLabel={booking.title}
        onPress={() => router.push(`/request-sent/${booking.id}`)}
      >
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <Badge
              label={t('statusAwaiting')}
              background={colors.orangeSoft}
              color={colors.orangeInk}
            />
            <Txt size={11} color={colors.textFaint}>
              sent {sentAt}
            </Txt>
          </View>
          <Txt font="displayBold" size={15} style={{ marginTop: 9 }}>
            {booking.title}
          </Txt>
          <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
            {booking.subtitle}
          </Txt>
          <Txt size={11.5} color={colors.textFaint} style={{ marginTop: 9 }}>
            {booking.providerFirstName} {t('usuallyConfirms').toLowerCase()}
          </Txt>
        </Card>
      </Touch>
    );
  }

  if (booking.status === 'ticket') {
    return (
      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Badge label={t('statusTicket')} />
          <Txt size={11} color={colors.textFaint}>
            {booking.dates}
          </Txt>
        </View>
        <Txt font="displayBold" size={15} style={{ marginTop: 9 }}>
          {booking.title}
        </Txt>
        <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
          {booking.subtitle}
        </Txt>
      </Card>
    );
  }

  const isCancelled = booking.status === 'cancelled';

  return (
    <Card style={styles.card}>
      <Badge
        label={isCancelled ? t('statusCancelled') : t('statusDeclined')}
        background={colors.border}
        color={colors.textMuted}
      />
      <Txt font="displayBold" size={15} style={{ marginTop: 9 }} color={colors.textMuted}>
        {booking.title}
      </Txt>
      <Txt size={12} color={colors.textFaint} style={{ marginTop: 2 }}>
        {booking.subtitle}
      </Txt>
      {isCancelled ? (
        <Txt size={11.5} color={colors.textFaint} style={{ marginTop: 7 }}>
          {t('refundedAmount', { amount: inr(booking.refundAmount ?? 0) })}
        </Txt>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: gutter, paddingTop: 6 },
  tabs: { flexDirection: 'row', gap: 8, marginTop: 12 },
  card: { paddingHorizontal: 17, paddingVertical: 15 },
  darkCard: {
    backgroundColor: colors.ink,
    borderRadius: radius.card,
    paddingHorizontal: 17,
    paddingVertical: 15,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  darkActions: { flexDirection: 'row', gap: 9, marginTop: 11 },
  darkBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.onDarkLine,
    borderRadius: radius.chip,
    paddingVertical: 8,
  },
  cancelLink: { marginTop: 10, paddingVertical: 4 },
});
