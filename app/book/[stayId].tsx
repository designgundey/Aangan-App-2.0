import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import {
  Badge,
  Body,
  Card,
  FareSummary,
  PrimaryButton,
  Screen,
  ScreenHeader,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { ApiError } from '@/api/client';
import { useStay } from '@/data/useStays';
import {
  cancellationLabel,
  findRate,
  formatDateLong,
  formatRange,
  inr,
  leadRate,
  nightsBetween,
  queryFromParams,
  quote,
} from '@/data/search';
import { useI18n } from '@/i18n';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';
import { colors, radius, readingMax, useLayout } from '@/theme';

type PayMode = 'now' | 'atStay';

/** REVIEW & BOOK — the checkout step between a rate and a confirmation. */
export default function BookScreen() {
  const params = useLocalSearchParams<{ stayId: string; rate?: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { state, bookInstant, requestBooking, bookViaApi, usingApi } = useStore();
  const { isDesktop } = useLayout();

  const { stay, loading } = useStay(params.stayId);
  const query = useMemo(() => queryFromParams(params), [params]);
  const nights = nightsBetween(query.checkIn, query.checkOut);

  const [payMode, setPayMode] = useState<PayMode>('atStay');
  const [name, setName] = useState(state.user.name);
  const [phone, setPhone] = useState(state.user.phone);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  /** Set when the server says these nights went to someone else — the form can't be retried. */
  const [datesGone, setDatesGone] = useState(false);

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

  const rate = findRate(stay, params.rate) ?? leadRate(stay, query) ?? stay.rates[0];

  const fare = quote({
    rate,
    nights,
    rooms: query.rooms,
    hasPass: state.hasPass,
    payMode,
  });

  const nameOk = name.trim().length >= 2;
  const phoneOk = phone.replace(/\D/g, '').length >= 10;
  const valid = nameOk && phoneOk;

  const submit = async () => {
    setTouched(true);
    setSubmitError(null);
    if (!valid || submitting) return;

    // Browsing is free; booking is what the pass unlocks. That rule predates
    // this flow and still holds, so the CTA diverts rather than failing.
    // `next` brings the guest straight back here once the ₹12 has settled.
    if (!state.hasPass) {
      router.push(`/pass?next=${encodeURIComponent(here)}`);
      return;
    }

    // Booking against the server needs an account; the pass is bought against one too.
    if (usingApi && !state.signedIn) {
      router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}`);
      return;
    }

    const shared = {
      type: 'stay' as const,
      subjectId: stay.id,
      title: stay.name,
      subtitle: `${formatRange(query.checkIn, query.checkOut)} · ${nights} ${
        nights === 1 ? t('night') : t('nights')
      } · ${query.adults} ${t('guests').toLowerCase()} · ${rate.room}`,
      providerName: stay.hostName,
      providerFirstName: stay.hostFirstName,
      amount: fare.total,
      room: rate.room,
      guests: query.adults + query.children,
      dates: formatRange(query.checkIn, query.checkOut),
      message: message.trim() || undefined,
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      nights,
      roomCount: query.rooms,
      rateId: rate.id,
      fare,
      freeCancelHours: rate.freeCancelHours,
      listingType: stay.listingType ?? 'homestay',
      instant: rate.instant,
      // The introduction is what the fee buys, so the host's number and pin travel with the
      // booking rather than being fetched again on the confirmation screen.
      providerPhone: stay.providerPhone ?? null,
      latitude: stay.latitude ?? null,
      longitude: stay.longitude ?? null,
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
        // The booking row exists by now; only its payment was abandoned. It stays pending and
        // the guest can pay from Trips, so this is not an error state.
        if (err instanceof PaymentCancelled) {
          setSubmitError(t('paymentCancelled'));
        } else if (err instanceof ApiError && err.isSupportRequired) {
          // The guest cannot pay from here, so send them where they can — and bring them back.
          router.push(`/pass?next=${encodeURIComponent(here)}`);
        } else if (err instanceof ApiError && err.isConflict) {
          // Someone else took these nights while this screen was open. Sending them back to the
          // stay is the only useful move: the dates on this screen can no longer be booked.
          setSubmitError(t('bookDatesGoneBody'));
          setDatesGone(true);
        } else if (err instanceof ApiError && err.isAuth) {
          router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}`);
        } else {
          setSubmitError((err as Error).message);
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (rate.instant) {
      const booking = bookInstant(shared);
      router.replace(`/confirmed/${booking.id}`);
    } else {
      const booking = requestBooking(shared);
      router.replace(`/request-sent/${booking.id}`);
    }
  };

  const ctaLabel = !state.hasPass
    ? `${t('passCta')} →`
    : rate.instant
      ? `${t('payAndBook', { amount: inr(fare.payNow) })} →`
      : `${t('ctaRequestBook')} →`;

  /* ── Blocks ────────────────────────────────────────────────────────────── */

  const tripCard = (
    <Card style={styles.block}>
      <Slab size={10}>{t('yourStay')}</Slab>
      <Txt font="displayBold" size={16} style={{ marginTop: 6 }}>
        {stay.name}
      </Txt>
      <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
        {stay.area}
      </Txt>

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

      <View style={styles.roomRow}>
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={13}>
            {rate.room}
          </Txt>
          <Txt size={11.5} color={colors.textMuted}>
            {rate.plan} · {rate.bed}
          </Txt>
        </View>
        <Txt size={11.5} color={colors.textFaint}>
          {t('nightsRooms', { nights, rooms: query.rooms })}
        </Txt>
      </View>
    </Card>
  );

  const guestCard = (
    <Card style={styles.block}>
      <Slab size={10}>{t('guestDetails')}</Slab>
      <Field
        label={t('fieldName')}
        value={name}
        onChange={setName}
        error={touched && !nameOk ? t('errName') : undefined}
      />
      <Field
        label={t('fieldPhone')}
        value={phone}
        onChange={setPhone}
        keyboardType="phone-pad"
        error={touched && !phoneOk ? t('errPhone') : undefined}
      />
      <Field
        label={`${t('fieldEmail')} · ${t('optional')}`}
        value={email}
        onChange={setEmail}
        keyboardType="email-address"
      />
      {/* `messageLabel` already carries its own "(optional)" marker. */}
      <Field
        label={t('messageLabel')}
        value={message}
        onChange={setMessage}
        placeholder={t('messagePlaceholder')}
        multiline
      />
    </Card>
  );

  const payCard = (
    <Card style={styles.block}>
      <Slab size={10}>{t('paymentTitle')}</Slab>
      <View style={{ gap: 9, marginTop: 10 }}>
        <PayOption
          active={payMode === 'atStay'}
          onPress={() => setPayMode('atStay')}
          title={t('payAtStayTitle')}
          meta={t('payAtStayMeta', { amount: inr(fare.taxes + fare.serviceFee) })}
        />
        <PayOption
          active={payMode === 'now'}
          onPress={() => setPayMode('now')}
          title={t('payNowTitle')}
          meta={t('payNowMeta')}
        />
      </View>
      <Txt size={11} color={colors.textFaint} style={{ marginTop: 10 }}>
        {t('paymentDemoNote')}
      </Txt>
    </Card>
  );

  const policyCard = (
    <Card style={styles.block}>
      <View style={styles.policyHead}>
        <Slab size={10} style={{ flex: 1 }}>
          {t('cancellationTitle')}
        </Slab>
        <Badge
          label={rate.freeCancelHours > 0 ? t('badgeFreeCancel') : t('nonRefundable')}
          background={rate.freeCancelHours > 0 ? colors.greenTint : colors.border}
          color={rate.freeCancelHours > 0 ? colors.green : colors.textMuted}
        />
      </View>
      <Txt size={12.5} color={colors.textBody} style={{ marginTop: 8, lineHeight: 19 }}>
        {cancellationLabel(rate)}.{' '}
        {rate.freeCancelHours > 0 ? t('policyThen') : t('policyNonRefundable')}
      </Txt>
      <Txt size={11.5} color={colors.textFaint} style={{ marginTop: 6 }}>
        {rate.instant ? t('policyInstant') : t('policyRequest')}
      </Txt>
    </Card>
  );

  const cta = (
    <View>
      <PrimaryButton
        label={
          datesGone ? t('bookDatesGoneCta') : submitting ? t('booking') : ctaLabel
        }
        // Once the nights are gone, the only useful action is picking new ones — so the button
        // stops being "book" and becomes the way back to the stay.
        onPress={datesGone ? () => router.replace(`/stay/${stay.id}`) : submit}
        disabled={submitting}
        haptic="success"
      />
      {submitError ? (
        <Txt size={11.5} color={colors.danger} center style={{ marginTop: 8 }}>
          {submitError}
        </Txt>
      ) : (
        <Txt size={11} color={colors.textFaint} center style={{ marginTop: 8 }}>
          {state.hasPass ? t('bookingTerms') : t('passBrowseFree')}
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
              {payCard}
              {policyCard}
            </View>
            <View style={styles.sumCol}>
              <FareSummary fare={fare} payMode={payMode} hasPass={state.hasPass} />
              <View style={{ marginTop: 14 }}>{cta}</View>
            </View>
          </View>
        </Body>
      </Screen>
    );
  }

  /* ── Phone ─────────────────────────────────────────────────────────────── */

  return (
    <Screen>
      <ScreenHeader title={t('reviewTitle')} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Body bottomPad={20} max={readingMax} contentContainerStyle={{ gap: 12, paddingTop: 8 }}>
          {tripCard}
          {guestCard}
          {payCard}
          {policyCard}
          <FareSummary fare={fare} payMode={payMode} hasPass={state.hasPass} />
        </Body>
        <View style={styles.footer}>{cta}</View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

/* ── Small form pieces ─────────────────────────────────────────────────────── */

function Field({
  label,
  value,
  onChange,
  placeholder,
  error,
  multiline,
  keyboardType,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string;
  multiline?: boolean;
  keyboardType?: 'phone-pad' | 'email-address';
}) {
  return (
    <View style={{ marginTop: 12 }}>
      <Slab size={9.5}>{label}</Slab>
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

function PayOption({
  active,
  onPress,
  title,
  meta,
}: {
  active: boolean;
  onPress: () => void;
  title: string;
  meta: string;
}) {
  return (
    <Touch
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      accessibilityLabel={title}
      onPress={onPress}
      style={[styles.payOption, active && styles.payOptionOn]}
    >
      <View style={[styles.radio, active && styles.radioOn]}>
        {active ? <View style={styles.radioDot} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Txt font="bodyBold" size={13}>
          {title}
        </Txt>
        <Txt size={11.5} color={colors.textMuted} style={{ marginTop: 1 }}>
          {meta}
        </Txt>
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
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
    fontFamily: 'Instrument_500Medium',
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
  policyHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 28,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  split: { flexDirection: 'row', gap: 30, alignItems: 'flex-start', marginTop: 10 },
  formCol: { flex: 1, minWidth: 0, gap: 12 },
  sumCol: { width: 340 },
});
