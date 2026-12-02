import { Ticket } from 'phosphor-react-native';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import * as apiEndpoints from '@/api/endpoints';
import type { BookingDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { rupees, usePassPrice, usePrice } from '@/lib/prices';
import { PassOffer } from './PassOffer';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';
import { radius } from '@/theme';

import { PriceBreakup } from './PriceBreakup';
import { Sheet } from './Sheet';
import { Txt } from './Txt';
import { Touch } from './ui';
import { useAgStyles, useAg, type Ag } from '@/ag';

/**
 * The board's booking flow for a traveller without the aangan pass: take the pass (₹1 the first
 * year, then ₹12, GST included; every booking free) or pay the ₹1 convenience fee for this booking
 * (GST included). Either payment ends with the booking confirmed. Same as the website's
 * components/listing-detail/BookingFeeModal.tsx.
 */
export function BookingFeeSheet({
  bookingId,
  onConfirmed,
  onClose,
}: {
  bookingId: string | null;
  onConfirmed: (booking: BookingDTO) => void;
  onClose: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { state, buyPass, syncBookings } = useStore();
  const pass = usePassPrice(state.user.supportExpiresAt);
  const firstPass = !state.user.supportExpiresAt;
  const fee = usePrice('booking_commission');
  const [busy, setBusy] = useState<'pass' | 'fee' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Paying the fee confirms the booking on the server; the pass makes checkout free. Checkout is
  // idempotent, so after either one it returns the confirmed booking.
  const finish = async (id: string) => {
    const booking = await apiEndpoints.checkoutBooking(id);
    void syncBookings().catch(() => {});
    onConfirmed(booking);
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
          // The money moved; the webhook settles it. Checkout below reads the result.
          if (!(err instanceof apiEndpoints.PaymentUnconfirmed)) throw err;
        }
      }
      await finish(bookingId);
    } catch (err) {
      if (!(err instanceof PaymentCancelled)) setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet visible={!!bookingId} onClose={onClose} title={t('feeTitle')}>
      <Txt size={13} lineHeight={19} color={c.inkMuted}>
        {t('feeBody')}
      </Txt>

      <Touch
        accessibilityRole="button"
        accessibilityLabel={`${t('feePassTitle')} ${rupees(pass.total)}`}
        disabled={!!busy}
        onPress={() => void pay('pass')}
        style={[styles.option, styles.optionMain]}
        testID="fee-take-pass"
      >
        <View style={styles.optionTop}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ticket size={20} color={c.r} />
            <Txt font="bodyBold" size={15} color={c.inkStrong}>
              {t('feePassTitle')}
            </Txt>
          </View>
          <Txt font="displayBlack" size={17} color={c.r}>
            {rupees(pass.total)}
          </Txt>
        </View>
        {busy === 'pass' ? (
          <Txt size={12.5} color={c.inkMuted} style={{ marginTop: 4 }}>
            {t('passBuying')}
          </Txt>
        ) : (
          <PassOffer renewing={!firstPass} compact style={{ marginTop: 8 }} />
        )}
      </Touch>

      <Touch
        accessibilityRole="button"
        accessibilityLabel={`${t('feeOnceTitle')} ${rupees(fee.total)}`}
        disabled={!!busy}
        onPress={() => void pay('fee')}
        style={styles.option}
        testID="fee-pay-once"
      >
        <View style={styles.optionTop}>
          <Txt font="bodyBold" size={15} color={c.inkStrong} style={{ flex: 1 }}>
            {t('feeOnceTitle')}
          </Txt>
          <Txt font="displayBlack" size={17} color={c.inkStrong}>
            {rupees(fee.total)} →
          </Txt>
        </View>
        <Txt size={12.5} color={c.inkMuted} style={{ marginTop: 4 }}>
          {busy === 'fee' ? t('passBuying') : t('feeOnceBody')}
        </Txt>
        <PriceBreakup breakup={fee} label={t('priceBookingFee')} style={{ marginTop: 10 }} />
      </Touch>

      {error ? (
        <Txt size={12.5} color={c.fail} style={{ marginTop: 10 }} testID="fee-error">
          {error}
        </Txt>
      ) : null}
      <Txt size={11.5} color={c.inkMuted} style={{ marginTop: 12 }}>
        {t('feeNote')}
      </Txt>
    </Sheet>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  option: {
    marginTop: 12,
    padding: 14,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.surface,
  },
  optionMain: { borderWidth: 2, borderColor: c.r, backgroundColor: c.soft },
  optionTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
