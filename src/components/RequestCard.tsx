import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, View } from 'react-native';

import { AgText, Box, Button, FieldError, Icon, Status, useAg, useAgStyles, type Ag } from '@/ag';
import { ApiError } from '@/api/client';
import { useI18n } from '@/i18n';
import { payableAmount } from '@/lib/discount';
import { guideTripMessage, waLink } from '@/lib/tripMessages';
import {
  BAND_ICON,
  bookingStage,
  bookingType,
  journeySteps,
  stageStatus,
  TYPE_LABEL,
} from '@/provider/bookings/bookingStage';
import { useStore, type Booking } from '@/state/store';

/**
 * One booking, drawn as the website's host booking card (provider/dashboard/BookingCard.tsx):
 * a "Homestay booked" band, the listing and its status, the dates, people and amount, the journey
 * (Request sent → You accepted → Booking confirmed → Completed), what the guest asked for, the
 * guest, then the actions for that stage. Used by the Bookings tab for every booking and by the
 * dashboard for the requests waiting on the host.
 *
 * Contact rule: the guest's number, Call and WhatsApp show only once the booking is CONFIRMED.
 */
export function RequestCard({ booking: b }: { booking: Booking }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { state, confirmBooking, declineBooking, syncProviderInbox } = useStore();
  const [action, setAction] = useState<'confirm' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const s = bookingStage(b);
  // A pending booking the host must answer (the website's awaiting_host); otherwise it waits on payment.
  const waitsOnHost = s === 0 && b.awaitingHost !== false;
  const status = stageStatus(s, waitsOnHost);
  const steps = journeySteps(s, waitsOnHost);
  const at = steps.map((x) => x.done).lastIndexOf(true);
  const provider = state.provider;
  const type = bookingType(b, provider?.role);
  const confirmed = s === 2;
  const phone = confirmed ? (b.guestPhone ?? '') : '';
  const digits = phone.replace(/\D/g, '');
  const guestName = b.guestName ?? b.providerName ?? t('agBkGuestFallback');
  const amount = b.appliedDiscount ? payableAmount(b.amount, b.appliedDiscount) : b.amount;
  const when = b.dates || new Date(b.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const people = b.guests == null ? '' : `, ${b.guests === 1 ? t('agBkPerson1') : t('agBkPeople', { n: b.guests })}`;
  const placed = new Date(b.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  // Board: the guide sends the traveller one long WhatsApp message with the whole trip.
  const guideMessage =
    confirmed && type === 'guide' && phone
      ? waLink(phone, guideTripMessage({
          guestName: b.guestName,
          hostName: state.user?.name || provider?.businessName || '',
          businessName: provider?.businessName || '',
          date: b.checkIn,
          endDate: b.checkOut,
          guests: b.guests,
          services: b.services?.length ? b.services.map((name) => ({ name })) : [{ name: b.room || b.title }],
          meetingPoint: provider?.location,
          phone: provider?.contactPhone,
          notes: b.message,
        }))
      : null;

  const act = async (kind: 'confirm' | 'decline') => {
    if (action) return;
    setError(null);
    setAction(kind);
    try {
      if (kind === 'confirm') {
        // Accepting takes the dates off the market (PATCH /bookings/:id/confirm).
        await confirmBooking(b.id);
        if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } else {
        await declineBooking(b.id);
      }
      if (state.providerLive) await syncProviderInbox().catch(() => {});
    } catch (err) {
      // A 409 means the nights went to someone else while the request sat in the inbox: worth
      // saying plainly, because the host's next move is to tell the guest, not retry.
      setError(
        err instanceof ApiError && err.isConflict
          ? t('bookDatesGoneBody')
          : (err as Error).message || t(kind === 'confirm' ? 'agBkAcceptFailed' : 'retry')
      );
    } finally {
      setAction(null);
    }
  };

  // Declining cancels the guest's request, so it asks first (the website opens its decline sheet).
  const askDecline = () => {
    if (action) return;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(t('agBkDeclineAsk'))) void act('decline');
      return;
    }
    Alert.alert(t('agBkDeclineAsk'), t('agBkDeclineAskBody'), [
      { text: t('agBkKeep'), style: 'cancel' },
      { text: t('decline'), style: 'destructive', onPress: () => void act('decline') },
    ]);
  };

  const open = (url: string) => void Linking.openURL(url).catch(() => {});

  return (
    <Box style={styles.card} testID={`booking-${b.id}`}>
      <View style={styles.band}>
        <Icon name={BAND_ICON[type] ?? 'home'} size={16} color={c.r} />
        <AgText variant="eyebrow" style={{ flex: 1 }} numberOfLines={1}>
          {t('agBkBand', { type: TYPE_LABEL[type] ? t(TYPE_LABEL[type]) : type })}
        </AgText>
      </View>

      <View style={styles.head}>
        <AgText variant="section" style={{ flex: 1 }} numberOfLines={2}>{b.title}</AgText>
        <Status tone={status.tone} testID={`booking-status-${b.id}`}>{t(status.key)}</Status>
      </View>

      <AgText variant="body" style={styles.line}>
        {when}{people}.
        {amount > 0 ? <AgText variant="body" style={[styles.line, styles.strong]}> ₹{amount.toLocaleString('en-IN')}</AgText> : null}
        {b.appliedDiscount ? ` (${t('agBkVoucher', { n: b.appliedDiscount })})` : ''}
      </AgText>

      {s >= 0 ? (
        <View accessibilityLabel={t('agBkJourney')} style={styles.journey} testID={`booking-journey-${b.id}`}>
          {steps.map((step, j) => {
            const reached = j <= at;
            return (
              <View key={step.key} style={styles.step}>
                {j > 0 ? (
                  <View style={styles.ln}>
                    {[0, 1, 2, 3, 4].map((d) => (
                      <View key={d} style={[styles.lnDot, { backgroundColor: reached ? c.r : c.outline }]} />
                    ))}
                  </View>
                ) : null}
                <View style={[styles.dot, reached && { backgroundColor: c.r, borderColor: c.r }]}>
                  {j === at ? <Icon name="check" size={14} color={c.onR} /> : null}
                </View>
                <AgText variant="label" color={reached ? c.inkStrong : c.inkMuted}>{t(step.key)}</AgText>
              </View>
            );
          })}
        </View>
      ) : null}

      {b.message || b.services?.length || b.room || b.routeName ? (
        <View style={styles.more}>
          {b.message ? <AgText variant="small" color={c.ink7} style={{ fontStyle: 'italic' }}>“{b.message}”</AgText> : null}
          {b.services?.length ? (
            <AgText variant="small" color={c.ink7} testID={`request-asked-${b.id}`}>
              {t('agBkAskedFor')}: <AgText variant="small" style={styles.strong}>{b.services.join(', ')}</AgText>
            </AgText>
          ) : null}
          {b.room ? (
            <AgText variant="small" color={c.ink7} testID={`booking-room-${b.id}`}>
              {t('agBkRoom')}: <AgText variant="small" style={styles.strong}>{b.room}</AgText>
            </AgText>
          ) : null}
          {b.routeName ? (
            <AgText variant="small" color={c.ink7}>
              {t('agBkRoute')}: <AgText variant="small" style={styles.strong}>{b.routeName}</AgText>
            </AgText>
          ) : null}
        </View>
      ) : null}

      {b.status === 'declined' ? (
        <View style={styles.cxban} testID={`booking-cancelled-${b.id}`}>
          <Icon name="close" size={18} color={c.fail} />
          <AgText variant="small" style={[styles.strong, { flex: 1 }]}>{t('agBkDeclined')}</AgText>
        </View>
      ) : null}

      <AgText variant="small" testID={`booking-guest-${b.id}`}>
        {t('agBkGuest')}: <AgText variant="small" color={c.r} style={{ fontFamily: 'NotoSans_500Medium' }}>{guestName}</AgText>
        {phone ? ` · ${phone}` : ''}
        {' · '}{t('agBkPlaced')}: {placed}
      </AgText>
      {waitsOnHost ? <AgText variant="small" testID={`booking-request-note-${b.id}`}>{t('agBkRequestNote')}</AgText> : null}
      {s === 1 ? <AgText variant="small">{t('agBkAcceptedNote')}</AgText> : null}
      <FieldError testID={`booking-error-${b.id}`}>{error}</FieldError>

      {waitsOnHost ? (
        <View style={styles.btns}>
          <Button
            variant="primary"
            size="sm"
            label={action === 'confirm' ? t('agBkLoading') : t('agBkAccept')}
            disabled={action !== null}
            onPress={() => void act('confirm')}
            testID={`booking-accept-${b.id}`}
          />
          <Button
            variant="stop"
            size="sm"
            icon="close"
            label={action === 'decline' ? t('agBkLoading') : t('decline')}
            disabled={action !== null}
            onPress={askDecline}
            testID={`booking-cancel-${b.id}`}
          />
        </View>
      ) : confirmed && (digits || guideMessage) ? (
        <View style={styles.btns}>
          {digits ? (
            <Button variant="tonal" size="sm" icon="phone" label={t('agBkCall')} onPress={() => open(`tel:${phone}`)} testID={`booking-call-${b.id}`} />
          ) : null}
          {digits ? (
            <Button
              variant="tonal"
              size="sm"
              icon="wa"
              label={t('agBkWhatsApp')}
              onPress={() => open(waLink(phone, t('agBkWaMessage', { name: b.guestName ?? '', listing: b.title })))}
              testID={`booking-wa-${b.id}`}
            />
          ) : null}
          {guideMessage ? (
            <Button variant="tonal" size="sm" icon="news" label={t('agBkTripDetails')} onPress={() => open(guideMessage)} testID={`guide-message-${b.id}`} />
          ) : null}
        </View>
      ) : null}
    </Box>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  // .ag-host-trip: the band runs to the card's edges, so no top padding and the corners clip it.
  card: { paddingTop: 0, overflow: 'hidden', gap: 10 },
  band: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: c.blush,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  line: { fontSize: 16, lineHeight: 24, letterSpacing: 0.3 },
  strong: { fontFamily: 'NotoSans_500Medium', color: c.inkStrong },
  journey: { marginVertical: 4 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingVertical: 4 },
  // From the dot above to this one (rows are 44 high, dots 26 and centred).
  ln: { position: 'absolute', left: 12, top: -11, height: 22, width: 2, justifyContent: 'space-between' },
  lnDot: { width: 2, height: 2, borderRadius: 1 },
  dot: {
    zIndex: 1,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: c.hairline,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  more: { gap: 2 },
  cxban: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.failLine,
    backgroundColor: c.failBg,
  },
  btns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
