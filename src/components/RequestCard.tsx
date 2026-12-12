import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { AgText, Box, Button, FieldError, Icon, Status, useAg, useAgStyles, type Ag } from '@/ag';
import { ApiError, isApiEnabled } from '@/api/client';
import { answerCancelRequest, hostCancelBooking, markNoShow } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { guideTripMessage, waLink } from '@/lib/tripMessages';
import {
  BAND_ICON,
  bookingStage,
  bookingType,
  cancelledTitle,
  isNoShow,
  journeySteps,
  reasonLine,
  rideLine,
  stageStatus,
  TYPE_LABEL,
} from '@/provider/bookings/bookingStage';
import { HostCancelSheet } from '@/provider/bookings/HostCancelSheet';
import { useStore, type Booking } from '@/state/store';

/**
 * One booking, drawn as the website's host booking card (provider/dashboard/BookingCard.tsx):
 * a "Homestay booked" band, the listing and its status, the dates, people and amount, the journey
 * (Request sent → You accepted → Booking confirmed → Completed), what the guest asked for, the room
 * or the ride, who cancelled and why, a guest's cancel request, the guest, then the actions for that
 * stage: Accept / Decline (with a reason), Accept cancellation / Keep booking, Call / WhatsApp,
 * Guest did not come, and Cancel booking (with a reason). Used by the Bookings tab for every
 * booking and by the dashboard for the requests waiting on the host.
 *
 * Contact, as the website: the guest's number, Call and WhatsApp show whenever the server sends a
 * number (it decides when a host may see it).
 */
export function RequestCard({ booking: b, highlight }: { booking: Booking; highlight?: boolean }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { state, confirmBooking, declineBooking, syncProviderInbox } = useStore();
  const [action, setAction] = useState<'confirm' | 'answer-accept' | 'answer-keep' | 'noshow' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [noShowAsk, setNoShowAsk] = useState(false);

  const s = bookingStage(b);
  const host = b.host ?? {};
  // A pending booking the host must answer (the website's awaiting_host); otherwise it waits on payment.
  const waitsOnHost = s === 0 && b.awaitingHost !== false;
  const noShow = isNoShow(b);
  const status = stageStatus(s, waitsOnHost, noShow);
  const steps = journeySteps(s, waitsOnHost, host);
  const at = steps.map((x) => x.done).lastIndexOf(true);
  const provider = state.provider;
  const type = bookingType(b, provider?.role);
  const phone = b.guestPhone ?? '';
  const digits = phone.replace(/\D/g, '');
  const guestName = b.guestName ?? b.providerName ?? t('agBkGuestFallback');
  // The booking's own amount, as the website's card shows it (no voucher maths here).
  const amount = Number(b.amount) || 0;
  const when = b.dates || new Date(b.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const people = b.guests == null ? '' : `, ${b.guests === 1 ? t('agBkPerson1') : t('agBkPeople', { n: b.guests })}`;
  const placed = new Date(b.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const request = s >= 0 && host.cancelRequest ? host.cancelRequest : null;
  const kept = s === 2 && !request && !!host.cancelRequestKept;
  const ride = rideLine(t, host);
  const cxTitle = s < 0 ? cancelledTitle(b) : null;
  // A no-show's reason is the title itself; only a note is added.
  const cxReason = s < 0 ? reasonLine(t, noShow ? null : host.cancelReason, host.cancelNote) : '';
  // Talking to the server (a server id); the local demo's rows go through the store instead.
  const live = isApiEnabled() && state.signedIn && !b.id.startsWith('b-');

  // Board: the guide sends the traveller one long WhatsApp message with the whole trip, once they
  // said yes: the services asked for (every service when the guest did not pick) with price and
  // unit, and the listing's own place to meet.
  const guideMessage =
    type === 'guide' && (s === 1 || s === 2)
      ? waLink(phone, guideTripMessage({
          guestName: b.guestName,
          hostName: state.user?.name || provider?.businessName || '',
          businessName: provider?.businessName || '',
          date: b.checkIn,
          endDate: b.checkOut,
          guests: b.guests,
          services: (b.listingServices ?? []).filter((sv) => !b.services?.length || b.services.includes(sv.name)),
          meetingPoint: b.listingLocation || provider?.location,
          phone: provider?.contactPhone,
          notes: b.message,
        }))
      : null;

  const refresh = async () => {
    if (state.providerLive) await syncProviderInbox().catch(() => {});
  };

  const run = async (kind: NonNullable<typeof action>, call: () => Promise<unknown>, failKey: 'agBkAcceptFailed' | 'agBkCxFailed') => {
    if (action) return;
    setError(null);
    setAction(kind);
    try {
      await call();
      await refresh();
      return true;
    } catch (err) {
      // Accept's 409 has several causes (cancelled, date passed, the plan lapsed, dates taken).
      // Only `dates_taken` gets the "nights went to someone else" line; the rest say the server's
      // own sentence, as the website does, so a lapsed plan tells the host to renew.
      setError(
        kind === 'confirm' && err instanceof ApiError && err.isConflict && (err.code === 'dates_taken' || !err.message)
          ? t('bookDatesGoneBody')
          : (err as Error).message || t(failKey)
      );
      return false;
    } finally {
      setAction(null);
    }
  };

  const accept = () =>
    void run('confirm', async () => {
      // Accepting confirms the booking (PATCH /bookings/:id/confirm).
      await confirmBooking(b.id);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }, 'agBkAcceptFailed');

  const answer = (a: 'accept' | 'keep') => void run(a === 'accept' ? 'answer-accept' : 'answer-keep', () => answerCancelRequest(b.id, a), 'agBkCxFailed');

  const markGone = async () => {
    if (await run('noshow', () => markNoShow(b.id), 'agBkCxFailed')) setNoShowAsk(false);
  };

  // Declining or cancelling carries the host's reason; an error stays in the sheet.
  const doCancel = async (reason: string, note: string) => {
    if (live) {
      await hostCancelBooking(b.id, reason, note);
      await refresh();
    } else {
      await declineBooking(b.id);
    }
    setCancelling(false);
  };

  const open = (url: string) => void Linking.openURL(url).catch(() => {});

  // From the trip's first day to a week after it, the host can say the guest never came.
  const noShowBtn =
    live && host.noShowOpen && !request && !noShowAsk ? (
      <Button size="sm" icon="close" label={t('agBkStNoShow')} disabled={action !== null} onPress={() => setNoShowAsk(true)} testID={`booking-noshow-${b.id}`} />
    ) : null;

  const declineBtn =
    s >= 0 && s < 3 && !request ? (
      <Button
        variant="stop"
        size="sm"
        icon="close"
        label={s >= 1 ? t('agBkCxGo') : t('decline')}
        disabled={action !== null}
        onPress={() => setCancelling(true)}
        testID={`booking-cancel-${b.id}`}
      />
    ) : null;

  const busyLabel = t('agBkLoading');

  return (
    <Box style={[styles.card, highlight && { borderColor: c.r, borderWidth: 3 }]} testID={`booking-${b.id}`}>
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
      </AgText>

      {s >= 0 ? (
        <View accessibilityLabel={t('agBkJourney')} style={styles.journey} testID={`booking-journey-${b.id}`}>
          {steps.map((step, j) => {
            const reached = j <= at;
            return (
              <View key={`${step.key}-${j}`} style={styles.step}>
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

      {b.message || b.services?.length || b.room || b.routeName || ride ? (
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
          {ride ? (
            <AgText variant="small" color={c.ink7} testID={`booking-ride-${b.id}`}>
              {t('agBkRide')}: <AgText variant="small" style={styles.strong}>{ride}</AgText>
            </AgText>
          ) : null}
        </View>
      ) : null}

      {cxTitle ? (
        <View style={styles.cxban} testID={`booking-cancelled-${b.id}`}>
          <Icon name="close" size={18} color={c.fail} />
          <View style={{ flex: 1, gap: 2 }}>
            <AgText variant="small" style={styles.strong}>{t(cxTitle)}</AgText>
            {cxReason ? <AgText variant="small" color={c.ink7}>{cxReason}</AgText> : null}
            {host.cancelLate ? <AgText variant="small" color={c.ink7}>{t('agBkCxLate')}</AgText> : null}
          </View>
        </View>
      ) : null}

      {request ? (
        <View style={[styles.cxban, styles.warn]} testID={`booking-cancel-request-${b.id}`}>
          <Icon name="bell" size={18} color={c.pending} />
          <View style={{ flex: 1, gap: 2 }}>
            <AgText variant="small" color={c.pending} style={{ fontFamily: 'NotoSans_500Medium' }}>{t('agBkCxHreq')}</AgText>
            <AgText variant="small" color={c.pending}>
              {reasonLine(t, request.reason, request.note)}{request.late ? ` · ${t('agBkCxLate')}` : ''}
            </AgText>
          </View>
        </View>
      ) : null}
      {kept ? <AgText variant="small" testID={`booking-cancel-kept-${b.id}`}>{t('agBkCxKeptHost')}</AgText> : null}

      <AgText variant="small" testID={`booking-guest-${b.id}`}>
        {t('agBkGuest')}: <AgText variant="small" color={c.r} style={{ fontFamily: 'NotoSans_500Medium' }}>{guestName}</AgText>
        {phone ? ` · ${phone}` : ''}
        {' · '}{t('agBkPlaced')}: {placed}
      </AgText>
      {waitsOnHost ? <AgText variant="small" testID={`booking-request-note-${b.id}`}>{t('agBkRequestNote')}</AgText> : null}
      {s === 1 ? <AgText variant="small">{t('agBkAcceptedNote')}</AgText> : null}
      <FieldError testID={`booking-error-${b.id}`}>{error}</FieldError>

      {request ? (
        <View style={styles.btns}>
          <Button
            variant="stop"
            size="sm"
            label={action === 'answer-accept' ? busyLabel : t('agBkCxAccept')}
            disabled={action !== null}
            onPress={() => answer('accept')}
            testID={`booking-cxaccept-${b.id}`}
          />
          <Button
            size="sm"
            label={action === 'answer-keep' ? busyLabel : t('agBkCxKeep')}
            disabled={action !== null}
            onPress={() => answer('keep')}
            testID={`booking-cxkeep-${b.id}`}
          />
          {digits ? (
            <Button variant="tonal" size="sm" icon="phone" label={t('agBkCall')} onPress={() => open(`tel:${phone}`)} testID={`booking-call-${b.id}`} />
          ) : null}
        </View>
      ) : waitsOnHost ? (
        <View style={styles.btns}>
          <Button
            variant="primary"
            size="sm"
            label={action === 'confirm' ? busyLabel : t('agBkAccept')}
            disabled={action !== null}
            onPress={accept}
            testID={`booking-accept-${b.id}`}
          />
          {declineBtn}
        </View>
      ) : s >= 0 && s < 3 ? (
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
          {noShowBtn}
          {declineBtn}
        </View>
      ) : s === 3 && noShowBtn ? (
        <View style={styles.btns}>{noShowBtn}</View>
      ) : null}

      {noShowAsk ? (
        <Box tone="blush" flat testID={`booking-noshow-confirm-${b.id}`} style={{ gap: 10 }}>
          <AgText variant="small" color={c.inkStrong}>{t('agBkNoShowQ')}</AgText>
          <View style={styles.btns}>
            <Button
              variant="stop"
              size="sm"
              label={action === 'noshow' ? busyLabel : t('agBkNoShowYes')}
              disabled={action !== null}
              onPress={() => void markGone()}
              testID={`booking-noshow-yes-${b.id}`}
            />
            <Button size="sm" label={t('agBkBack')} disabled={action !== null} onPress={() => setNoShowAsk(false)} testID={`booking-noshow-back-${b.id}`} />
          </View>
        </Box>
      ) : null}

      <HostCancelSheet
        booking={b}
        visible={cancelling}
        mode={b.status === 'pending' ? 'host_decline' : 'host_cancel'}
        onSubmit={doCancel}
        onClose={() => setCancelling(false)}
      />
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
  // .ag-cxban.no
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
  // .ag-cxban.warn
  warn: { borderWidth: 0, backgroundColor: c.pendingBg },
  btns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
