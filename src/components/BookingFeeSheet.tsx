import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { sendBooking } from '@/api/bookingFlow';
import * as apiEndpoints from '@/api/endpoints';
import type { BookingDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { rupees, usePassPrice, usePrice } from '@/lib/prices';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';
import { AgSheet, AgText, FieldError, Icon, Press, useAg, useAgStyles, type Ag } from '@/ag';

import { PassOffer } from './PassOffer';
import { PriceBreakup } from './PriceBreakup';

/**
 * A traveller without the aangan pass sends a request only after picking: take the pass (every
 * request free for a year) or pay ₹1 for this one. Either payment ends with the request sent to
 * the host (POST /bookings/{id}/send). Same as the website's
 * components/listing-detail/BookingFeeModal.tsx. Closing it leaves the request unsent.
 */
export function BookingFeeSheet({
  bookingId,
  onConfirmed,
  onClose,
}: {
  bookingId: string | null;
  /** The sent request (`awaiting_host` says whether the host must accept it). */
  onConfirmed: (booking: BookingDTO) => void;
  onClose: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { state, buyPass, refreshUser } = useStore();
  const pass = usePassPrice(state.user.supportExpiresAt);
  const firstPass = !state.user.supportExpiresAt;
  const fee = usePrice('booking_commission');
  const [busy, setBusy] = useState<'pass' | 'fee' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Paying the fee sends the request on the server; with the pass, /send sends it free. /send is
  // safe to repeat, so calling it after either one returns the sent request.
  const finish = async (id: string) => {
    await refreshUser().catch(() => {});
    onConfirmed(await sendBooking(id));
  };

  const pay = async (choice: 'pass' | 'fee') => {
    if (!bookingId || busy) return;
    setBusy(choice);
    setError(null);
    try {
      if (choice === 'pass') {
        await buyPass();
      } else {
        try {
          await apiEndpoints.payBookingFee(bookingId, { name: state.user.name, contact: state.user.phone });
        } catch (err) {
          // The money moved; the webhook settles it. /send below reads the result.
          if (!(err instanceof apiEndpoints.PaymentUnconfirmed)) throw err;
        }
      }
      await finish(bookingId);
    } catch (err) {
      await refreshUser().catch(() => {});
      if (!(err instanceof PaymentCancelled)) setError((err as Error).message || t('bkFeeFailed'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AgSheet visible={!!bookingId} onClose={onClose} testID="booking-fee-modal">
      <AgText variant="eyebrow">{t('bkFeeSendEyebrow')}</AgText>
      <AgText variant="section" accessibilityRole="header" style={{ marginTop: 2, paddingRight: 44 }}>{t('bkFeeSendTitle')}</AgText>
      <AgText variant="small" style={{ marginTop: 6 }}>{t('bkFeeSendBody')}</AgText>

      {/* Two ways to pay, each a tap that starts its payment (not a choice to confirm later). */}
      <Press
        accessibilityRole="button"
        accessibilityLabel={`${t('feePassTitle')} ${rupees(pass.total)}`}
        accessibilityState={{ disabled: !!busy }}
        disabled={!!busy}
        onPress={() => void pay('pass')}
        style={[styles.option, styles.optionMain]}
        testID="fee-take-pass"
      >
        <Icon name="badge" size={22} color={c.r} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.optionTop}>
            <AgText variant="lead" style={{ flex: 1 }}>{t('feePassTitle')}</AgText>
            <AgText variant="lead" color={c.r}>{rupees(pass.total)}</AgText>
          </View>
          {busy === 'pass' ? (
            <AgText variant="small">{t('agBkLoading')}</AgText>
          ) : (
            <PassOffer renewing={!firstPass} compact style={{ marginTop: 4 }} />
          )}
        </View>
      </Press>

      <Press
        accessibilityRole="button"
        accessibilityLabel={`${t('bkFeeSendFeeTitle')} ${rupees(fee.total)}`}
        accessibilityState={{ disabled: !!busy }}
        disabled={!!busy}
        onPress={() => void pay('fee')}
        style={styles.option}
        testID="fee-pay-once"
      >
        <Icon name="t_trip" size={22} color={c.r} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.optionTop}>
            <AgText variant="lead" style={{ flex: 1 }}>{t('bkFeeSendFeeTitle')}</AgText>
            <AgText variant="lead">{rupees(fee.total)}</AgText>
            <Icon name="arrowne" size={16} color={c.r} />
          </View>
          <AgText variant="small">{busy === 'fee' ? t('agBkLoading') : t('bkFeeSendFeeBody')}</AgText>
          <PriceBreakup breakup={fee} label={t('bkFeeRequestLabel')} style={{ marginTop: 8 }} />
        </View>
      </Press>

      <View style={{ marginTop: 10 }}>
        <FieldError testID="fee-error">{error}</FieldError>
      </View>
      <AgText variant="small" style={{ marginTop: 10, fontSize: 13 }}>{t('bkFeeSendNote')}</AgText>
    </AgSheet>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.outline,
    backgroundColor: c.surface,
  },
  optionMain: { borderColor: c.r, backgroundColor: c.rTint },
  optionTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
