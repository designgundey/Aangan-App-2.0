import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Box, Button, FieldError, Icon, Press, Status, TextArea, useAg, useAgStyles, type Ag, type IconName } from '@/ag';
import { ApiError } from '@/api/client';
import { askToCancel, checkoutBooking, guestCancelBooking, suggestionForAangan, withdrawCancelRequest } from '@/api/endpoints';
import type { MyBookingDTO } from '@/api/types';
import { BookingFeeSheet } from '@/components/BookingFeeSheet';
import { ShareStoryButton } from '@/components/AfterTrip';
import { ReviewSheet } from '@/components/ReviewSheet';
import { formatTripDates } from '@/data/search';
import { useI18n, type StringKey } from '@/i18n';
import { canGuestCancel, guestCancelMode, guestCancelledTitle, guestJourney, guestStatus, isLate, isPast } from '@/lib/myTrips';
import { niceTime, reasonLine } from '@/provider/bookings/bookingStage';
import { HostCancelSheet, type CancelMode } from '@/provider/bookings/HostCancelSheet';

const BAND_ICON: Record<string, IconName> = { homestay: 'home', driver: 'car', guide: 'trek', cafe: 'cup', shop: 'bag' };
const TYPE_KEY: Record<string, StringKey> = {
  homestay: 'mtTypeHomestay', driver: 'mtTypeDriver', guide: 'mtTypeGuide', cafe: 'mtTypeCafe', shop: 'mtTypeShop',
};

const waNumber = (p: string) => { const d = p.replace(/\D/g, ''); return d.length === 10 ? `91${d}` : d; };
const mapsUrl = (h: NonNullable<MyBookingDTO['host_contact']>) =>
  h.latitude != null && h.longitude != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${h.latitude},${h.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.address || '')}`;

/**
 * One booking on My trip, as the website's TripCard (frontend/src/components/TripCard.tsx): a band
 * naming the service, the place and its status, one line of details, the request journey, then
 * what the traveller can do now (call, WhatsApp, directions, confirm, rate, report a problem,
 * cancel). Cancelling asks for a reason: a request or an accepted booking is cancelled at once; a
 * confirmed one sends the host a cancel request, which they accept or keep, and which the
 * traveller can take back.
 */
export function TripCard({ booking: b, onChanged }: { booking: MyBookingDTO; onChanged: () => void }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState<'undo' | 'confirm' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [feeFor, setFeeFor] = useState<string | null>(null);
  const [rateOpen, setRateOpen] = useState(false);
  const [problemOpen, setProblemOpen] = useState(false);
  const [problem, setProblem] = useState('');
  const [problemState, setProblemState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [problemSheet, setProblemSheet] = useState(false);

  const past = isPast(b);
  const cancelled = b.status === 'cancelled';
  const confirmed = b.status === 'confirmed';
  const noShow = cancelled && b.cancel_reason === 'no_show';
  const title = b.listing?.title || b.listing_title;
  const type = String(b.listing_type || '');
  const typeLabel = TYPE_KEY[type] ? t(TYPE_KEY[type]) : type.replace(/^./, (x) => x.toUpperCase());
  const status = guestStatus(b, past);
  const steps = guestJourney(b, past);
  const stage = steps.map((x) => x.done).lastIndexOf(true);
  const cxTitle = cancelled ? guestCancelledTitle(b) : null;
  const canCancel = canGuestCancel({ status: b.status, cancelRequested: !!b.cancel_request }, past);
  const cancelMode: CancelMode = guestCancelMode(b.status);
  const contact = confirmed && !past ? b.host_contact : null;
  const amount = b.amount ?? b.amount_due;
  const dates = b.check_in ? formatTripDates(b.check_in, b.check_out) : '';
  const people = b.guests ? (Number(b.guests) === 1 ? t('mtOnePerson') : t('mtNPeople', { n: b.guests })) : '';
  const ride = [
    b.pickup_time ? t('agBkPickupAt', { time: niceTime(b.pickup_time) }) : null,
    b.pickup_place || b.drop_place ? [b.pickup_place, b.drop_place].map((x) => x || '…').join(' → ') : null,
    b.days ? (Number(b.days) === 1 ? t('agBkDay1') : t('agBkNDays', { n: b.days })) : null,
  ].filter(Boolean).join(' · ');
  const bookedOn = new Date(b.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const message = (e: unknown) => (e instanceof Error && e.message) || t('agBkCxFailed');
  const open = (url: string) => void Linking.openURL(url).catch(() => {});

  const submitCancel = async (reason: string, note: string) => {
    if (cancelMode === 'guest_request') await askToCancel(b.id, reason, note);
    else await guestCancelBooking(b.id, reason, note);
    setCancelOpen(false);
    onChanged();
  };
  const undo = async () => {
    setBusy('undo');
    setErr(null);
    try { await withdrawCancelRequest(b.id); onChanged(); } catch (e) { setErr(message(e)); } finally { setBusy(null); }
  };
  // After the host accepts, the traveller confirms (free with the pass, else the ₹1 fee).
  const confirm = async () => {
    setBusy('confirm');
    setErr(null);
    try {
      await checkoutBooking(b.id);
      onChanged();
    } catch (e) {
      if (e instanceof ApiError && e.isFeeRequired) setFeeFor(b.id);
      else setErr(message(e));
    } finally {
      setBusy(null);
    }
  };
  const sendProblem = async () => {
    if (problem.trim().length < 5) return;
    setProblemState('sending');
    try {
      await suggestionForAangan(`Problem with this booking: ${problem.trim()}`, b.id);
      setProblemState('sent');
      setProblemSheet(true);
      setProblem('');
    } catch {
      setProblemState('error');
    }
  };

  return (
    <Box style={styles.card} testID={`my-trip-card-${b.id}`}>
      <View style={[styles.band, cancelled && { backgroundColor: c.soft }]}>
        <Icon name={BAND_ICON[type] ?? 'pin'} size={16} color={cancelled ? c.inkMuted : c.r} />
        <AgText variant="eyebrow" color={cancelled ? c.inkMuted : c.r} numberOfLines={1} style={{ flex: 1 }}>
          {t('mtBand', { type: typeLabel })}
        </AgText>
      </View>

      <View style={styles.head}>
        <Press accessibilityRole="link" onPress={() => router.push(`/listing/${b.listing_id}` as never)} style={{ flex: 1, minWidth: 0 }}>
          <AgText variant="section" numberOfLines={2} style={styles.h}>{title}</AgText>
        </Press>
        <Status tone={status.tone} testID={`trip-status-${b.id}`}>{t(status.key)}</Status>
      </View>
      {b.listing?.location ? (
        <View style={styles.loc}>
          <Icon name="pin" size={14} color={c.r} />
          <AgText variant="small" numberOfLines={1} style={{ flex: 1 }}>{b.listing.location}</AgText>
        </View>
      ) : null}

      <AgText variant="body" color={c.ink7} testID="trip-details">
        {[dates, people].filter(Boolean).join(', ')}.
        {!cancelled && amount ? (
          <AgText variant="body" style={styles.strong} testID={`trip-amount-${b.id}`}> ₹{Number(amount).toLocaleString('en-IN')}</AgText>
        ) : null}
      </AgText>
      {b.room_name || b.route_name || ride ? (
        <View style={{ gap: 2 }} testID={`trip-more-${b.id}`}>
          {b.room_name ? <More icon="home" text={b.room_name} /> : null}
          {b.route_name ? <More icon="car" text={b.route_name} /> : null}
          {ride ? <More icon="pin" text={ride} /> : null}
        </View>
      ) : null}
      <AgText variant="small">{t('mtBookedOn')} {bookedOn}</AgText>

      {!cancelled ? (
        <View accessibilityLabel={t('mtStatus')} style={styles.journey} testID={`trip-journey-${b.id}`}>
          {steps.map((step, j) => {
            const reached = j <= stage;
            return (
              <View key={`${step.key}-${j}`} style={styles.step}>
                {j > 0 ? (
                  <View style={styles.ln}>
                    {[0, 1, 2, 3, 4].map((d) => <View key={d} style={[styles.lnDot, { backgroundColor: j <= stage ? c.r : c.outline }]} />)}
                  </View>
                ) : null}
                <View style={[styles.dot, reached && { backgroundColor: c.r, borderColor: c.r }]}>
                  {reached ? <Icon name="check" size={14} color={c.onR} /> : null}
                </View>
                <AgText variant="label" color={reached ? c.inkStrong : c.inkMuted}>{t(step.key)}</AgText>
              </View>
            );
          })}
        </View>
      ) : null}

      {cxTitle ? (
        <View style={styles.cxban} testID={`trip-cancelled-${b.id}`}>
          <Icon name="close" size={18} color={c.fail} />
          <View style={{ flex: 1, gap: 2 }}>
            <AgText variant="small" style={styles.strong}>{t(cxTitle)}</AgText>
            {reasonLine(t, noShow ? null : b.cancel_reason, b.cancel_note) ? (
              <AgText variant="small" color={c.ink7}>{reasonLine(t, noShow ? null : b.cancel_reason, b.cancel_note)}</AgText>
            ) : null}
            {b.cancel_late ? <AgText variant="small" color={c.ink7}>{t('agBkCxLate')}</AgText> : null}
          </View>
        </View>
      ) : null}
      {!cancelled && b.cancel_request ? (
        <View style={[styles.cxban, styles.warn]} testID={`trip-cancel-request-${b.id}`}>
          <Icon name="bell" size={18} color={c.pending} />
          <View style={{ flex: 1, gap: 6 }}>
            <AgText variant="small" color={c.pending} style={{ fontFamily: 'NotoSans_500Medium' }}>{t('mtCxReq')}</AgText>
            <AgText variant="small" color={c.pending}>{t('mtCxWait')}</AgText>
            <AgText variant="small" color={c.pending}>{reasonLine(t, b.cancel_request.reason, b.cancel_request.note)}</AgText>
            <Button size="sm" label={busy === 'undo' ? t('agBkLoading') : t('mtCxUndo')} disabled={busy !== null} onPress={() => void undo()}
              testID={`trip-cancel-undo-${b.id}`} style={{ alignSelf: 'flex-start' }} />
          </View>
        </View>
      ) : null}
      {!cancelled && !b.cancel_request && b.cancel_request_kept && confirmed && !past ? (
        <View style={[styles.cxban, styles.plain]} testID={`trip-cancel-kept-${b.id}`}>
          <Icon name="phone" size={18} color={c.r} />
          <AgText variant="small" color={c.ink7} style={{ flex: 1 }}>{t('mtCxKept')}</AgText>
        </View>
      ) : null}

      {contact ? (
        <View style={{ gap: 8 }} testID={`trip-contact-${b.id}`}>
          <View>
            <AgText variant="label" color={c.inkStrong}>{t('mtContactTitle')}</AgText>
            <AgText variant="small">{t('mtContactNote')}</AgText>
          </View>
          {contact.address ? (
            <View style={styles.loc}>
              <Icon name="pin" size={16} color={c.r} />
              <AgText variant="small" color={c.ink7} style={{ flex: 1 }}>{contact.address}</AgText>
            </View>
          ) : null}
          <View style={styles.btns}>
            {contact.phone ? (
              <Button variant="tonal" size="sm" icon="phone" label={t('mtCall')} onPress={() => open(`tel:${contact.phone}`)} testID={`trip-call-${b.id}`} />
            ) : null}
            {contact.whatsapp ? (
              <Button variant="tonal" size="sm" icon="wa" label={t('mtWhatsApp')} onPress={() => open(`https://wa.me/${waNumber(contact.whatsapp!)}`)} testID={`trip-whatsapp-${b.id}`} />
            ) : null}
            {contact.address || contact.latitude != null ? (
              <Button variant="tonal" size="sm" icon="pin" label={t('mtDirections')} onPress={() => open(mapsUrl(contact))} testID={`trip-directions-${b.id}`} />
            ) : null}
          </View>
        </View>
      ) : null}

      {b.awaiting_host ? (
        <View style={[styles.note, { backgroundColor: c.pendingBg }]} testID={`trip-waiting-${b.id}`}>
          <Icon name="bell" size={16} color={c.pending} />
          <AgText variant="small" color={c.pending} style={{ flex: 1 }}>{t('mtWaitingNote')}</AgText>
        </View>
      ) : null}
      {b.status === 'accepted' ? (
        <View style={[styles.note, { backgroundColor: c.rTint, flexDirection: 'column', alignItems: 'flex-start' }]} testID={`trip-accepted-${b.id}`}>
          <AgText variant="label" color={c.r}>{t('mtAcceptedNote')}</AgText>
          <Button size="sm" go label={busy === 'confirm' ? t('agBkLoading') : t('mtConfirmCta')} disabled={busy !== null} onPress={() => void confirm()}
            testID={`trip-confirm-${b.id}`} />
        </View>
      ) : null}
      <FieldError testID={`trip-error-${b.id}`}>{err}</FieldError>

      {b.completed ? (
        <View style={styles.btns} testID={`after-trip-${b.id}`}>
          {!b.reviewed ? <Button size="sm" variant="primary" icon="star" label={t('afterTripRate')} onPress={() => setRateOpen(true)} testID={`rate-trip-${b.id}`} /> : null}
          <ShareStoryButton place={title} />
        </View>
      ) : null}

      {confirmed || noShow ? (
        problemState === 'sent' ? (
          <AgText variant="small" color={c.ok} testID={`problem-sent-${b.id}`}>{t('mtProblemSent')}</AgText>
        ) : problemOpen ? (
          <View style={{ gap: 8 }} testID={`problem-form-${b.id}`}>
            <TextArea label={t('mtProblemTitle')} value={problem} onChangeText={setProblem} maxLength={1900} numberOfLines={3}
              placeholder={t('mtProblemPh')} error={problemState === 'error' ? t('mtProblemError') : undefined} testID={`problem-${b.id}`} />
            <View style={styles.btns}>
              <Button size="sm" label={t('mtProblemSend')} disabled={problemState === 'sending' || problem.trim().length < 5}
                onPress={() => void sendProblem()} testID={`problem-send-${b.id}`} />
              <Button size="sm" variant="text" label={t('mtCancel')} onPress={() => setProblemOpen(false)} />
            </View>
          </View>
        ) : (
          <Press accessibilityRole="button" onPress={() => setProblemOpen(true)} style={styles.problemLink} testID={`problem-open-${b.id}`}>
            <AgText variant="small" color={c.inkMuted} style={{ textDecorationLine: 'underline' }}>{t('mtProblemOpen')}</AgText>
          </Press>
        )
      ) : null}

      {canCancel ? (
        <Button variant="stop" size="sm" icon="close" label={confirmed ? t('mtCxAsk') : t('mtCancel')} onPress={() => setCancelOpen(true)}
          testID={`cancel-booking-${b.id}`} style={{ alignSelf: 'flex-start' }} />
      ) : null}

      <HostCancelSheet
        booking={{ id: b.id, title, dates }}
        visible={cancelOpen}
        mode={cancelMode}
        late={isLate(b)}
        submitTestID={`confirm-cancel-${b.id}`}
        onSubmit={submitCancel}
        onClose={() => setCancelOpen(false)}
      />
      <BookingFeeSheet bookingId={feeFor} onClose={() => setFeeFor(null)} onConfirmed={() => { setFeeFor(null); onChanged(); }} />
      <ReviewSheet listingId={b.listing_id} listingTitle={title} bookingId={b.id} visible={rateOpen} onClose={() => setRateOpen(false)}
        onPosted={onChanged} onNeedsPass={() => router.push('/pass' as never)} />
      <AgSheet visible={problemSheet} onClose={() => setProblemSheet(false)} title={t('mtProblemSentTitle')} testID={`problem-sent-sheet-${b.id}`}
        footer={<Button variant="primary" block center label={t('agBkFeedbackDone')} onPress={() => setProblemSheet(false)} />}>
        <AgText variant="body">{t('mtProblemSent')}</AgText>
      </AgSheet>
    </Box>
  );
}

function More({ icon, text }: { icon: IconName; text: string }) {
  const { c } = useAg();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
      <View style={{ marginTop: 3 }}><Icon name={icon} size={14} color={c.r} /></View>
      <AgText variant="small" style={{ flex: 1 }}>{text}</AgText>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  // .ag-account-trip: the band runs to the card's edges.
  card: { paddingTop: 0, overflow: 'hidden', gap: 10 },
  band: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: -16, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: c.blush2 },
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  h: { fontSize: 18, lineHeight: 24 },
  loc: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: -4 },
  strong: { fontFamily: 'NotoSans_500Medium', color: c.inkStrong },
  journey: { marginVertical: 4 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingVertical: 4 },
  ln: { position: 'absolute', left: 12, top: -11, height: 22, width: 2, justifyContent: 'space-between' },
  lnDot: { width: 2, height: 2, borderRadius: 1 },
  dot: { zIndex: 1, width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: c.hairline, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  cxban: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: c.failLine, backgroundColor: c.failBg },
  warn: { borderWidth: 0, backgroundColor: c.pendingBg },
  plain: { borderWidth: 0, backgroundColor: c.soft },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 },
  btns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  problemLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
});
