import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Box, Button, Icon, useAg, useAgStyles, type Ag } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { getListing, withdrawCancelRequest } from '@/api/endpoints';
import type { ListingDTO, MyBookingDTO } from '@/api/types';
import { Body, Photo, Screen } from '@/components';
import { useListingContact } from '@/data/useListingContact';
import { useI18n, type StringKey } from '@/i18n';
import { callProvider, canContact, whatsappProvider } from '@/lib/contact';
import { formatTripDates } from '@/data/search';
import { canGuestCancel, guestCancelledTitle, guestCancelMode, isLate } from '@/lib/myTrips';
import { reasonLine } from '@/provider/bookings/bookingStage';
import { HostCancelSheet } from '@/provider/bookings/HostCancelSheet';
import { useBooking, useStore } from '@/state/store';

const TYPE_KEY: Record<string, StringKey> = {
  homestay: 'mtTypeHomestay', driver: 'mtTypeDriver', guide: 'mtTypeGuide', cafe: 'mtTypeCafe', shop: 'mtTypeShop',
};

/**
 * The booking confirmation, as the website's components/BookingConfirmation.tsx: the done mark,
 * "Trip locked in", the place, the booking ID with Copy, the host with Call and a WhatsApp message
 * that carries the booking ID, then View my bookings and Explore spots / Find drivers.
 *
 * This screen is also where a "booking confirmed" notification lands, so it keeps the website's
 * My Trips cancel rule (lib/myTrips guestCancelMode): a confirmed booking can only be asked to
 * cancel, with a reason; the host accepts or keeps it.
 */
export default function Confirmed() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { cancelBooking, syncBookings } = useStore();
  const booking = useBooking(id);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [undoError, setUndoError] = useState<string | null>(null);

  // Notifications land here from the copy on the phone, which can be behind (a host's decline, a
  // no-show, a cancel answered): read the server's on every visit, as My Trips does on the website.
  useEffect(() => {
    void syncBookings().catch(() => {});
  }, [syncBookings]);
  const [copied, setCopied] = useState(false);
  const [listing, setListing] = useState<ListingDTO | null>(null);
  const contact = useListingContact(booking?.status === 'confirmed' ? booking.subjectId : undefined, {
    phone: booking?.providerPhone,
    latitude: booking?.latitude,
    longitude: booking?.longitude,
  });

  // The photo and the place line, as the website's sheet reads them off the booking's listing.
  const listingId = booking?.subjectId;
  useEffect(() => {
    if (!listingId || !isApiEnabled()) return;
    const ctrl = new AbortController();
    getListing(listingId, ctrl.signal).then(setListing).catch(() => {});
    return () => ctrl.abort();
  }, [listingId]);

  const goTrips = () => router.replace('/trips' as never);

  if (!booking) {
    return (
      <Screen>
        <View style={styles.empty}>
          <AgText variant="small" style={{ textAlign: 'center' }}>{t('b3BookingGone')}</AgText>
          <Button label={t('bkSeeTrips')} onPress={goTrips} style={{ marginTop: 16 }} />
        </View>
      </Screen>
    );
  }

  const cancelled = booking.status === 'cancelled';
  // How it ended, in My Trips' words (website TripCard): declined by the host, cancelled by the host
  // or the team or you, or "the host says you did not come", and the reason given.
  const endedKey = cancelled
    ? guestCancelledTitle({
        status: booking.status,
        cancel_reason: booking.cancelReason ?? null,
        declined: booking.declined === true,
        cancelled_by: booking.cancelledBy ?? null,
      } as MyBookingDTO)
    : null;
  const endedReason = cancelled
    ? reasonLine(t, booking.cancelReason === 'no_show' ? null : booking.cancelReason, booking.cancelNote)
    : '';
  const undo = async () => {
    setUndoing(true);
    setUndoError(null);
    try {
      await withdrawCancelRequest(booking.id);
      await syncBookings();
    } catch (e) {
      setUndoError((e as Error).message || t('agBkCxFailed'));
    } finally {
      setUndoing(false);
    }
  };
  const type = String(booking.listingType || listing?.type || '');
  const typeLabel = TYPE_KEY[type] ? t(TYPE_KEY[type]) : type;
  const guests = booking.guests || 1;
  const hostName = booking.providerName && booking.providerName !== 'Host' ? booking.providerName : '';
  const phone = contact.phone;
  const reachable = canContact(phone);
  const labels = { unavailable: t('contactUnavailable'), failed: t('contactFailed') };
  const mode = guestCancelMode(booking.status);
  const showCancel = canGuestCancel(booking, !!booking.completed);

  const copyId = () => {
    void Clipboard.setStringAsync(booking.id)
      .then(() => setCopied(true))
      .catch(() => {});
  };

  return (
    <Screen>
      <Body bottomPad={32} contentContainerStyle={{ paddingTop: 30, gap: 16 }}>
        <View style={styles.done} testID="booking-confirmation-modal">
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
            style={[styles.dot, { backgroundColor: cancelled ? c.fail : c.r }]}>
            <Icon name={cancelled ? 'close' : 'check'} size={28} color={c.onR} />
          </View>
          <AgText variant="eyebrow" color={cancelled ? c.fail : c.r}>
            {cancelled ? t('mtStCancelled') : t('mtJBooked')}
          </AgText>
          <AgText variant="pageTitle" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {cancelled ? t(endedKey ?? 'cancelledTitle') : t('b3TripLocked')}
          </AgText>
          <AgText variant="small" color={c.ink7} style={{ textAlign: 'center' }}>
            {cancelled
              ? endedReason || (endedKey && endedKey !== 'mtCxByYou' ? '' : t('cancelledBody'))
              : t('b3BookingNote', { type: typeLabel, title: booking.title })}
          </AgText>
        </View>

        {/* The place */}
        <View style={styles.summary}>
          <Photo uri={listing?.image} label={booking.title} width={64} height={64} radius={14} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <AgText variant="lead" numberOfLines={1}>{booking.title}</AgText>
            {listing?.location ? (
              <View style={styles.line}>
                <Icon name="pin" size={14} color={c.r} />
                <AgText variant="small" numberOfLines={1} style={{ flex: 1 }}>{listing.location}</AgText>
              </View>
            ) : null}
            {booking.checkIn ? (
              <View style={styles.line}>
                <Icon name="t_trip" size={14} color={c.r} />
                <AgText variant="small">{formatTripDates(booking.checkIn, booking.checkOut)}</AgText>
              </View>
            ) : null}
            <View style={styles.line}>
              <Icon name="person" size={14} color={c.r} />
              <AgText variant="small">{guests === 1 ? t('b3Guest1', { count: guests }) : t('b3GuestN', { count: guests })}</AgText>
            </View>
          </View>
        </View>

        {/* Booking ID */}
        <Box flat style={[styles.idRow, { backgroundColor: c.surface }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AgText variant="eyebrow">{t('b3BookingId')}</AgText>
            <AgText variant="body" numberOfLines={1}>{booking.id.slice(0, 12)}…</AgText>
          </View>
          <Button variant="text" label={copied ? t('svCopied') : t('copy')} onPress={copyId} testID="copy-booking-id" />
        </Box>

        {/* The host */}
        {!cancelled && (hostName || reachable) ? (
          <Box flat style={{ backgroundColor: c.surface, gap: 10 }}>
            <View style={{ gap: 2 }}>
              <AgText variant="eyebrow">{t('b3YourHost')}</AgText>
              {hostName ? <AgText variant="lead">{hostName}</AgText> : null}
              {phone ? <AgText variant="small">{phone}</AgText> : null}
            </View>
            {reachable ? (
              <View style={styles.row}>
                <Button size="sm" icon="phone" label={t('b3CallHost')} testID="confirm-call"
                  onPress={() => void callProvider(phone, labels)} />
                <Button size="sm" icon="wa" label={t('whatsappProvider')} testID="confirm-wa"
                  onPress={() => void whatsappProvider(phone, t('waMessageBooking', { title: booking.title, id: booking.id }), labels)} />
              </View>
            ) : null}
          </Box>
        ) : null}

        {/* Asked the host to cancel: waiting for them (website TripCard). */}
        {!cancelled && booking.cancelRequested ? (
          <View style={styles.cxban} testID={`trip-cancel-request-${booking.id}`}>
            <Icon name="bell" size={18} color={c.pending} />
            <View style={{ flex: 1, gap: 2 }}>
              <AgText variant="lead">{t('mtCxReq')}</AgText>
              <AgText variant="small">{t('mtCxWait')}</AgText>
              {/* Changed their mind: keep the booking, as My Trips' undo (website TripCard). */}
              <Button size="sm" label={undoing ? t('agBkLoading') : t('mtCxUndo')} disabled={undoing} onPress={() => void undo()}
                testID={`confirm-cancel-undo-${booking.id}`} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
              {undoError ? <AgText variant="small" color={c.fail}>{undoError}</AgText> : null}
            </View>
          </View>
        ) : null}

        <View style={{ gap: 10 }}>
          <Button variant="primary" go block label={t('b3ViewBookings')} onPress={goTrips} testID="confirm-view" />
          <View style={styles.row}>
            <Button size="sm" go icon="mountain" label={t('b3ExploreSpots')} style={{ flex: 1 }} testID="confirm-explore-spots"
              onPress={() => router.push('/category/spot' as never)} />
            <Button size="sm" go icon="car" label={t('b3FindDrivers')} style={{ flex: 1 }} testID="confirm-find-drivers"
              onPress={() => router.push('/category/driver' as never)} />
          </View>
        </View>

        {showCancel ? (
          <Button variant="stop" size="sm" icon="close" style={{ alignSelf: 'flex-start' }} testID={`cancel-booking-${booking.id}`}
            label={mode === 'guest_request' ? t('mtCxAsk') : t('mtCancel')} onPress={() => setCancelOpen(true)} />
        ) : null}
      </Body>

      <HostCancelSheet
        booking={{ id: booking.id, title: booking.title, dates: booking.subtitle }}
        visible={cancelOpen}
        mode={mode}
        late={isLate({ check_in: booking.checkIn ?? null, pickup_time: booking.pickupTime ?? null })}
        submitTestID={`confirm-cancel-${booking.id}`}
        onSubmit={async (reason, note) => {
          await cancelBooking(booking.id, reason, note);
          setCancelOpen(false);
        }}
        onClose={() => setCancelOpen(false)}
      />
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  done: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  dot: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', gap: 12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  idRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  cxban: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, backgroundColor: c.pendingBg },
});
