import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import {
  BookingFeeSheet,
  Body,
  Card,
  FilterPill,
  PrimaryButton,
  Screen,
  ScreenHeader,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { Ticket } from 'phosphor-react-native';
import { DateRangePicker } from '@/components/DateRangePicker';
import { ApiError } from '@/api/client';
import { BookingFeeRequired, listingAvailability } from '@/api/endpoints';
import { useStay } from '@/data/useStays';
import {
  formatDateLong,
  formatRange,
  inr,
  nightsBetween,
  queryFromParams,
} from '@/data/search';
import { useI18n } from '@/i18n';
import { guestsNightsLabel, homestayTotal } from '@/lib/pricing';
import { maxGuestsFor } from '@/lib/guestLimit';
import { PaymentCancelled } from '@/payments/razorpay';
import { rupees, usePrice } from '@/lib/prices';
import { useKeyboardOpen } from '@/components/useKeyboardOpen';
import { useStore } from '@/state/store';
import { colors, radius, readingMax, useLayout } from '@/theme';

/** REVIEW & BOOK — the checkout step between a rate and a confirmation. */
export default function BookScreen() {
  const keyboardOpen = useKeyboardOpen();
  const params = useLocalSearchParams<{ stayId: string; rate?: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { state, bookInstant, requestBooking, bookViaApi, usingApi, syncVouchers } = useStore();
  const { isDesktop } = useLayout();

  const { stay, loading } = useStay(params.stayId);
  const query = useMemo(() => queryFromParams(params), [params]);
  const nights = nightsBetween(query.checkIn, query.checkOut);

  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // A booking made without the pass, waiting for the ₹1 fee or the pass (board: "Without pass").
  const [feeFor, setFeeFor] = useState<string | null>(null);
  const bookingFee = usePrice('booking_commission');
  /** Set when the server says these nights went to someone else — the form can't be retried. */
  const [datesGone, setDatesGone] = useState(false);
  // These nights are held by this traveller's own earlier request: the way on is My Trips.
  const [ownRequest, setOwnRequest] = useState(false);
  const [selectedVoucherId, setSelectedVoucherId] = useState<string | null>(null);
  // A driver booking says which route (host dashboard km and places), as on the website.
  const [routeName, setRouteName] = useState<string>('');
  const [services, setServices] = useState<string[]>([]);
  // A driver or guide request is for one day, so the host knows what they are accepting and a
  // guide's seasons can be checked. Starts on the day the traveller searched for.
  const [tripDate, setTripDate] = useState<string>(() => queryFromParams(params).checkIn);
  const [pickingDate, setPickingDate] = useState(false);

  // Ask the server whether these nights are still free before the guest fills in the form, not
  // after: the 409 on submit is the last line of defence, not the first. A failed check says
  // nothing — the booking route still refuses a clash.
  const stayId = stay?.id;
  // A guide is booked like a driver: a request with people and notes, never overnight dates.
  const stayIsDriver = stay?.listingType === 'driver' || stay?.listingType === 'guide';
  useEffect(() => {
    if (!usingApi || !stayId || stayIsDriver || nights <= 0) return;
    const controller = new AbortController();
    listingAvailability(stayId, query.checkIn, query.checkOut, controller.signal)
      .then((ranges) => {
        if (ranges.length === 0) return;
        // The calendar does not say whose nights they are. If this traveller already asked for
        // them, say so (the server answers already_requested too) rather than "someone else".
        const mine = ranges.some((r) => r.mine) || state.bookings.some((b) =>
          b.subjectId === stayId && b.status !== 'cancelled' && !!b.checkIn && !!b.checkOut &&
          b.checkIn < query.checkOut && b.checkOut > query.checkIn);
        if (mine) {
          setSubmitError(t('bookAlreadyRequested'));
          setOwnRequest(true);
          return;
        }
        setSubmitError(t('bookDatesGoneBody'));
        setDatesGone(true);
      })
      .catch(() => {});
    return () => controller.abort();
    // `t` is stable per language; the dates and the stay are what decide whether to re-check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usingApi, stayId, stayIsDriver, nights, query.checkIn, query.checkOut]);

  /**
   * This screen's own path, carried to /pass (and to login) so the guest lands back on the
   * booking they were making rather than the home screen. Every search param is kept, not just
   * the rate — dropping the dates would return them to an empty stay.
   */
  const here = useMemo(() => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (key === 'stayId' || value == null) return;
      qs.set(key, Array.isArray(value) ? value[0] : String(value));
    });
    const suffix = qs.toString();
    return `/book/${params.stayId}${suffix ? `?${suffix}` : ''}`;
  }, [params]);

  // Declared before the early return below: a hook that only runs once the stay has loaded makes
  // the second render call more hooks than the first, which React treats as a crash.
  const selectedVoucher = useMemo(() => {
    return state.vouchers.find((v) => v.id === selectedVoucherId);
  }, [state.vouchers, selectedVoucherId]);

  if (!stay) {
    return (
      <Screen>
        <ScreenHeader title={t('reviewTitle')} />
        <View style={styles.centre}>
          {loading ? (
            <ActivityIndicator color={colors.green} />
          ) : (
            <Txt size={13} color={colors.textMuted} center>
              {t('stayUnavailableBody')}
            </Txt>
          )}
        </View>
      </Screen>
    );
  }

  // `useStay` is the app's generic listing adapter despite its historical name.
  // A driver reaches this checkout route too, but is a journey booking: it has
  // passengers and a fare, never rooms or overnight dates.
  const isDriver = stay.listingType === 'driver' || stay.listingType === 'guide';
  const isGuide = stay.listingType === 'guide';

  // What the host charges, for reference. The traveller settles it with them; booking itself is
  // free, so this screen moves no money at all.
  const hostTotal = isDriver
    ? stay.pricePerNight
    : homestayTotal(stay.pricePerNight, nights, query.adults + query.children);

  const discountAmount = selectedVoucher ? (hostTotal * selectedVoucher.discountPercentage) / 100 : 0;
  const finalTotal = hostTotal - discountAmount;

  // The website asks for dates, guests and a note — nothing else, because the account already
  // says who is booking. The name/phone/email form that used to sit here was validated on
  // every keystroke and then dropped on the floor: none of it was ever sent.
  // The server refuses more people than the listing takes (lib/bookingRules.ts); say so here
  // instead of letting the request fail.
  const maxGuests = stay.maxGuests ?? maxGuestsFor({ type: stay.listingType, extras: stay.extras });
  const tooManyGuests = query.adults + query.children > maxGuests;
  const valid = (isDriver || nights > 0) && query.adults >= 1 && !tooManyGuests;

  const submit = async () => {
    setSubmitError(null);
    if (!valid || submitting) return;

    // No pass needed to ask. Without one, checkout offers the pass or the ₹1 fee (BookingFeeSheet).
    // Booking against the server needs an account; the pass is bought against one too.
    if (usingApi && !state.signedIn) {
      router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}`);
      return;
    }

    const shared = {
      type: isDriver ? ('ride' as const) : ('stay' as const),
      subjectId: stay.id,
      title: stay.name,
      // A ride has no dates or nights; only the stay's subtitle carries them.
      subtitle: isDriver
        ? `${query.adults} ${t('guests').toLowerCase()}`
        : `${formatRange(query.checkIn, query.checkOut)} · ${nights} ${
            nights === 1 ? t('night') : t('nights')
          } · ${query.adults} ${t('guests').toLowerCase()}`,
      providerName: stay.hostName,
      providerFirstName: stay.hostFirstName,
      // The host's own price for the stay, recorded for reference. It is not collected here.
      amount: hostTotal,
      room: isDriver ? undefined : stay.rooms,
      guests: query.adults + query.children,
      dates: isDriver ? undefined : formatRange(query.checkIn, query.checkOut),
      message: message.trim() || undefined,
      checkIn: isDriver ? tripDate : query.checkIn,
      checkOut: isDriver ? undefined : query.checkOut,
      nights: isDriver ? undefined : nights,
      listingType: stay.listingType ?? 'homestay',
      // Every booking is confirmed at checkout, the way the website does. There is no
      // "instant" versus "on request" split: that belonged to a rate ladder, not to the model.
      instant: true,
      // An API request must not retain contact information while it is still pending. The
      // confirmation screen resolves it after the server confirms the booking.
      ...(usingApi
        ? {}
        : {
            providerPhone: stay.providerPhone ?? null,
            latitude: stay.latitude ?? null,
            longitude: stay.longitude ?? null,
          }),
      voucherId: selectedVoucherId ?? undefined,
      routeName: stay.listingType === 'driver' && routeName ? routeName : undefined,
      services: stay.listingType === 'guide' && services.length ? services : undefined,
    };

    // With a backend configured the booking is created and settled server-side;
    // otherwise it stays on the device, exactly as the prototype did.
    if (usingApi) {
      setSubmitting(true);
      try {
        const booking = await bookViaApi(shared);
        router.replace(
          booking.status === 'confirmed'
            ? `/confirmed/${booking.id}`
            : `/request-sent/${booking.id}`
        );
      } catch (err) {
        // Checkout moves no money, so a cancelled payment sheet can only come from the pass
        // purchase. Nothing was charged.
        if (err instanceof BookingFeeRequired) {
          setFeeFor(err.bookingId);
        } else if (err instanceof PaymentCancelled) {
          setSubmitError(t('paymentCancelled'));
        } else if (err instanceof ApiError && err.isSupportRequired) {
          // The guest cannot pay from here, so send them where they can — and bring them back.
          router.push(`/pass?next=${encodeURIComponent(here)}`);
        } else if (err instanceof ApiError && err.code === 'too_many_requests') {
          // Too many requests waiting on hosts: the server says how to free a place.
          setSubmitError((err as Error).message);
        } else if (err instanceof ApiError && err.code === 'already_requested') {
          // These nights are held by this traveller's own earlier request: point them to it.
          setSubmitError(t('bookAlreadyRequested'));
          setOwnRequest(true);
        } else if (err instanceof ApiError && err.isConflict) {
          // Someone else took these nights while this screen was open. Sending them back to the
          // stay is the only useful move: the dates on this screen can no longer be booked.
          setSubmitError(t('bookDatesGoneBody'));
          setDatesGone(true);
        } else if (err instanceof ApiError && err.isAuth) {
          router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}`);
        } else {
          // A voucher the server no longer accepts would fail every retry; drop it so the guest
          // can book without it, or pick another.
          if (selectedVoucherId && /voucher/i.test((err as Error).message)) {
            setSelectedVoucherId(null);
            void syncVouchers().catch(() => {});
          }
          setSubmitError((err as Error).message);
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // No backend configured — the bundled demo, which keeps the booking on the device.
    const booking = bookInstant(shared);
    router.replace(`/confirmed/${booking.id}`);
  };

  // Says what is actually about to happen. It used to read "Pay ₹4,500 & book" against a
  // Razorpay sheet; booking is free now, so the label just confirms.
  // Board: drivers, homestays and guides wait for the host's yes, so the button asks rather than
  // confirms (a team-curated listing still confirms at once and goes straight to the ticket).
  const asksHost = ['homestay', 'driver', 'guide'].includes(stay.listingType ?? 'homestay');
  const ctaLabel = `${asksHost ? t('requestToBook') : t('payFeeAndBook')} →`;

  /* ── Blocks ────────────────────────────────────────────────────────────── */

  const tripCard = (
    <Card style={styles.block}>
      <Slab size={10}>{isGuide ? t('yourGuide') : isDriver ? t('yourDriver') : t('yourStay')}</Slab>
      <Txt font="displayBold" size={16} style={{ marginTop: 6 }}>
        {stay.name}
      </Txt>
      <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
        {stay.area}
      </Txt>

      {isDriver ? (
        <View style={styles.rideRow}>
          <View style={{ flex: 1 }}>
            <Slab size={9.5}>{isGuide ? t('guidedFor') : t('privateCab')}</Slab>
            <Txt font="bodyBold" size={13.5} style={{ marginTop: 3 }}>
              {query.adults} {t('guests').toLowerCase()}
            </Txt>
          </View>
          <Txt font="bodyBold" size={14} color={colors.green}>
            {inr(stay.pricePerNight)}
            <Txt size={11} color={colors.textFaint}>
              {isGuide ? ` ${t('detailOnwards')}` : t('perDay')}
            </Txt>
          </Txt>
        </View>
      ) : (
      <View style={styles.dateRow}>
        <View style={styles.dateCell}>
          <Slab size={9.5}>{t('checkIn')}</Slab>
          <Txt font="bodyBold" size={13.5} style={{ marginTop: 3 }}>
            {formatDateLong(query.checkIn)}
          </Txt>
          <Txt size={11} color={colors.textFaint}>
            {t('checkInTime')}
          </Txt>
        </View>
        <View style={styles.dateDivider} />
        <View style={styles.dateCell}>
          <Slab size={9.5}>{t('checkOut')}</Slab>
          <Txt font="bodyBold" size={13.5} style={{ marginTop: 3 }}>
            {formatDateLong(query.checkOut)}
          </Txt>
          <Txt size={11} color={colors.textFaint}>
            {t('checkOutTime')}
          </Txt>
        </View>
      </View>
      )}

      {isDriver ? (
        <View style={{ marginTop: 12 }} testID="book-trip-date">
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Slab size={9.5}>Date</Slab>
              <Txt font="bodyBold" size={13.5} style={{ marginTop: 3 }}>
                {formatDateLong(tripDate)}
              </Txt>
            </View>
            <Touch onPress={() => setPickingDate((v) => !v)} testID="book-trip-date-change">
              <Txt font="bodyBold" size={12.5} color={colors.green}>
                {pickingDate ? 'Done' : 'Change'}
              </Txt>
            </Touch>
          </View>
          {pickingDate ? (
            <View style={{ marginTop: 8 }}>
              <DateRangePicker
                checkIn={tripDate}
                checkOut={tripDate}
                months={1}
                onChange={({ checkIn }) => {
                  setTripDate(checkIn);
                  setPickingDate(false);
                }}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {!isDriver ? <View style={styles.roomRow}>
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={13}>
            {stay.rooms}
          </Txt>
          <Txt size={11.5} color={colors.textMuted}>
            {guestsNightsLabel(query.adults + query.children, nights, {
              guest: t('guestOne'),
              guests: t('guests').toLowerCase(),
              night: t('night'),
              nights: t('nights'),
            })}
          </Txt>
        </View>
        <Txt font="bodyBold" size={13}>
          {inr(stay.pricePerNight)}
          <Txt size={11} color={colors.textFaint}>
            {t('perHead')}
          </Txt>
        </Txt>
      </View> : null}
    </Card>
  );

  const driverRoutes: { name: string; price?: number }[] = stay.listingType === 'driver' && Array.isArray((stay as any).extras?.routes)
    ? ((stay as any).extras.routes as any[])
      .map((r) => (typeof r === 'string' ? { name: r } : { name: String(r?.route || r?.name || ''), price: Number(r?.price) || undefined }))
      .filter((r) => r.name)
    : [];

  // A guide booking asks for some of the guide's services (board: "Asking for given items").
  const guideServices: { name: string; price?: number }[] = stay.listingType === 'guide' && Array.isArray((stay as any).extras?.services)
    ? ((stay as any).extras.services as any[])
      .map((s) => ({ name: String(s?.name || '').trim(), price: Number(s?.price) || undefined }))
      .filter((s) => s.name)
    : [];

  const guestCard = (
    <Card style={styles.block}>
      {guideServices.length ? (
        <View style={{ marginBottom: 12 }} testID="booking-services">
          <Slab size={10}>{t('bookingServices')}</Slab>
          <View style={styles.routeRow}>
            {guideServices.map((s) => (
              <FilterPill
                key={s.name}
                label={s.price ? `${s.name} · ₹${s.price.toLocaleString('en-IN')}` : s.name}
                active={services.includes(s.name)}
                activeBackground={colors.button}
                onPress={() => setServices((list) => (list.includes(s.name) ? list.filter((x) => x !== s.name) : [...list, s.name]))}
              />
            ))}
          </View>
        </View>
      ) : null}
      {driverRoutes.length ? (
        <View style={{ marginBottom: 12 }} testID="booking-route">
          <Slab size={10}>{t('bookingRoute')}</Slab>
          <View style={styles.routeRow}>
            {driverRoutes.map((r) => (
              <FilterPill
                key={r.name}
                label={r.price ? `${r.name} · ₹${r.price.toLocaleString('en-IN')}` : r.name}
                active={routeName === r.name}
                activeBackground={colors.button}
                onPress={() => setRouteName(routeName === r.name ? '' : r.name)}
              />
            ))}
          </View>
        </View>
      ) : null}
      <Slab size={10}>{isGuide ? t('messageLabelGuide') : isDriver ? t('messageLabelDriver') : t('messageLabel')}</Slab>
      <Field
        // The Slab above is the section heading; repeating it on the field printed the label
        // twice. Kept as the accessibility label only.
        hideLabel
        label={isGuide ? t('messageLabelGuide') : isDriver ? t('messageLabelDriver') : t('messageLabel')}
        value={message}
        onChange={setMessage}
        placeholder={t('messagePlaceholder')}
        multiline
      />
    </Card>
  );

  /**
   * What 1 Darjeeling charges, and what it does not.
   *
   * The two-option "Pay now / Pay at stay" card that used to sit here quoted the full room
   * total and sent nothing anywhere — `payMode` never left the screen. Underneath it, in every
   * build, ran the line "Prototype build — no payment is actually taken", immediately above a
   * live Razorpay sheet.
   */
  const payCard = (
    <Card style={styles.block}>
      <Slab size={10}>{t('paymentTitle')}</Slab>

      <View style={styles.feeRow}>
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={13}>
            {t('platformFeeLabel')}
          </Txt>
          <Txt size={11.5} lineHeight={17} color={colors.textMuted} style={{ marginTop: 2 }}>
            {state.hasPass ? t('platformFeeNote') : t('platformFeeNoPass', { total: rupees(bookingFee.total) })}
          </Txt>
        </View>
        <Txt font="displayBlack" size={20} color={colors.green}>
          {state.hasPass ? t('platformFeeFree') : rupees(bookingFee.total)}
        </Txt>
      </View>

      <View style={styles.feeDivider} />

      <View style={styles.feeRow}>
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={13}>
            {t('paidToHostLabel')}
          </Txt>
          <Txt size={11.5} lineHeight={17} color={colors.textMuted} style={{ marginTop: 2 }}>
            {isDriver ? t('paidToHostNoteGeneric') : t('paidToHostNote')}
          </Txt>
        </View>
        <Txt font="bodyBold" size={15} color={colors.textBody} style={discountAmount > 0 ? { textDecorationLine: 'line-through', color: colors.textMuted } : undefined}>
          {inr(hostTotal)}
        </Txt>
      </View>
      
      {discountAmount > 0 && (
        <View style={styles.feeRow}>
          <View style={{ flex: 1 }}>
            <Txt font="bodyBold" size={13} color={colors.green}>
              {t('voucherDiscount')}
            </Txt>
            <Txt size={11.5} lineHeight={17} color={colors.green} style={{ marginTop: 2 }}>
              {t('voucherPercentOff', { pct: selectedVoucher?.discountPercentage ?? 0 })}
            </Txt>
          </View>
          <Txt font="displayBold" size={16} color={colors.green}>
            - {inr(discountAmount)}
          </Txt>
        </View>
      )}

      {discountAmount > 0 && (
        <View style={styles.feeRow}>
          <View style={{ flex: 1 }}>
            <Txt font="bodyBold" size={13}>
              {t('voucherFinal')}
            </Txt>
          </View>
          <Txt font="displayBlack" size={17} color={colors.textBody}>
            {inr(finalTotal)}
          </Txt>
        </View>
      )}
    </Card>
  );

  const voucherCard = state.vouchers.length > 0 ? (
    <Card style={styles.block}>
      <Slab size={10}>{t('voucherApply')}</Slab>
      <View style={{ marginTop: 12, gap: 10 }}>
        {state.vouchers.map((v) => {
          const isSelected = selectedVoucherId === v.id;
          return (
            <Touch
              key={v.id}
              style={[styles.payOption, isSelected && styles.payOptionOn]}
              onPress={() => setSelectedVoucherId(isSelected ? null : v.id)}
            >
              <View style={[styles.radio, isSelected && styles.radioOn]}>
                {isSelected ? <View style={styles.radioDot} /> : null}
              </View>
              <Ticket size={24} color={isSelected ? colors.green : colors.gold} />
              <View style={{ flex: 1 }}>
                <Txt font="bodyBold" size={13.5} color={isSelected ? colors.green : colors.textBody}>
                  {t('voucherPercentOff', { pct: v.discountPercentage })}
                </Txt>
                <Txt size={12} color={colors.textMuted}>
                  {t('voucherReferralReward')}
                </Txt>
              </View>
            </Touch>
          );
        })}
      </View>
    </Card>
  ) : null;

  const policyCard = (
    <Card style={styles.block}>
      <Slab size={10}>{t('cancellationTitle')}</Slab>
      <Txt size={12.5} color={colors.textBody} style={{ marginTop: 8, lineHeight: 19 }}>
        {t('policyDirect')}
      </Txt>
      <Txt size={11.5} color={colors.textFaint} style={{ marginTop: 6 }}>
        {t('policyFeeNonRefundable')}
      </Txt>
    </Card>
  );

  const cta = (
    <View>
      <PrimaryButton
        label={
          ownRequest ? t('bookSeeTrips') : datesGone ? t('bookDatesGoneCta') : submitting ? t('booking') : ctaLabel
        }
        // Once the nights are gone, the only useful action is picking new ones — so the button
        // stops being "book" and becomes the way back to the stay.
        onPress={ownRequest ? () => router.replace('/trips' as never) : datesGone ? () => router.replace(`/stay/${stay.id}`) : submit}
        disabled={submitting || (!datesGone && tooManyGuests)}
        haptic="success"
      />
      {submitError || tooManyGuests ? (
        <Txt size={11.5} color={colors.danger} center style={{ marginTop: 8 }} testID="book-error">
          {submitError ?? t('bookTooManyGuests', { max: maxGuests })}
        </Txt>
      ) : (
        <Txt size={11} color={colors.textFaint} center style={{ marginTop: 8 }}>
          {state.hasPass ? t('bookingTerms') : t('bookFeeHint')}
        </Txt>
      )}
    </View>
  );

  /* ── Desktop: form left, sticky summary right ──────────────────────────── */

  if (isDesktop) {
    return (
      <Screen>
        <Body bottomPad={48} contentContainerStyle={{ paddingTop: 20 }}>
          <ScreenHeader title={t('reviewTitle')} />
          <View style={styles.split}>
            <View style={styles.formCol}>
              {tripCard}
              {guestCard}
              {policyCard}
            </View>
            <View style={styles.sumCol}>
              {voucherCard}
              {payCard}
              <View style={{ marginTop: 14 }}>{cta}</View>
            </View>
          </View>
        </Body>
      <BookingFeeSheet
        bookingId={feeFor}
        onClose={() => {
          // The request stays in My Trips, where it can be confirmed later.
          setFeeFor(null);
          router.replace('/trips' as never);
        }}
        onConfirmed={(b) => {
          setFeeFor(null);
          router.replace(`/confirmed/${b.id}`);
        }}
      />
      </Screen>
    );
  }

  /* ── Phone ─────────────────────────────────────────────────────────────── */

  return (
    <Screen>
      <ScreenHeader title={t('reviewTitle')} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
      >
        <Body bottomPad={20} max={readingMax} contentContainerStyle={{ gap: 12, paddingTop: 8 }}>
          {tripCard}
          {guestCard}
          {voucherCard}
          {payCard}
          {policyCard}
        </Body>
        <View style={[styles.footer, keyboardOpen && styles.footerTyping]}>{cta}</View>
      </KeyboardAvoidingView>
      <BookingFeeSheet
        bookingId={feeFor}
        onClose={() => {
          // The request stays in My Trips, where it can be confirmed later.
          setFeeFor(null);
          router.replace('/trips' as never);
        }}
        onConfirmed={(b) => {
          setFeeFor(null);
          router.replace(`/confirmed/${b.id}`);
        }}
      />
    </Screen>
  );
}

/* ── Small form pieces ─────────────────────────────────────────────────────── */

function Field({
  label,
  hideLabel,
  value,
  onChange,
  placeholder,
  error,
  multiline,
  keyboardType,
}: {
  label: string;
  /** The caller already renders a heading; keep `label` for screen readers only. */
  hideLabel?: boolean;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string;
  multiline?: boolean;
  keyboardType?: 'phone-pad' | 'email-address';
}) {
  return (
    <View style={{ marginTop: 12 }}>
      {hideLabel ? null : <Slab size={9.5}>{label}</Slab>}
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        accessibilityLabel={label}
        multiline={multiline}
        keyboardType={keyboardType}
        style={[styles.input, multiline && styles.inputMulti, !!error && styles.inputError]}
      />
      {error ? (
        <Txt size={11} color={colors.danger} style={{ marginTop: 4 }}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  routeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  block: { paddingHorizontal: 16, paddingVertical: 15 },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginTop: 13,
    backgroundColor: colors.greenTint,
    borderRadius: radius.cardXs,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  dateCell: { flex: 1 },
  rideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 13,
    backgroundColor: colors.greenTint,
    borderRadius: radius.cardXs,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  dateDivider: { width: 1, backgroundColor: colors.greenTintBorder, marginHorizontal: 12 },
  roomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    fontFamily: 'NotoSans_500Medium',
    fontSize: 14,
    color: colors.text,
    marginTop: 5,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    borderRadius: radius.tile,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  inputMulti: { minHeight: 66, textAlignVertical: 'top' },
  inputError: { borderColor: colors.danger },
  payOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.cardXs,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  payOptionOn: { borderColor: colors.green, backgroundColor: colors.greenTint },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.green },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.green },
  feeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  feeDivider: { height: 1, backgroundColor: colors.border, marginTop: 13 },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 28,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerTyping: { paddingBottom: 12 },
  split: { flexDirection: 'row', gap: 30, alignItems: 'flex-start', marginTop: 10 },
  formCol: { flex: 1, minWidth: 0, gap: 12 },
  sumCol: { width: 340 },
});
