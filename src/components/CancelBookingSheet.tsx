import React from 'react';
import { StyleSheet, View } from 'react-native';

import { inr } from '@/data/search';
import { useI18n } from '@/i18n';
import { useStore, type Booking } from '@/state/store';
import { colors, radius } from '@/theme';

import { Sheet } from './Sheet';
import { Slab, Txt } from './Txt';
import { PrimaryButton, SecondaryButton } from './ui';

/**
 * Cancellation with the refund shown *before* the guest commits. The quote is
 * recomputed at open time rather than stored, because how much comes back
 * depends on how close to check-in the cancellation happens.
 */
export function CancelBookingSheet({
  booking,
  visible,
  onClose,
  onCancelled,
}: {
  booking: Booking;
  visible: boolean;
  onClose: () => void;
  onCancelled?: () => void;
}) {
  const { t } = useI18n();
  const { cancelBooking, refundPreview } = useStore();

  const quote = refundPreview(booking);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('cancelTitle')}
      footer={
        <View style={styles.footer}>
          <SecondaryButton label={t('keepBooking')} onPress={onClose} style={{ flex: 1 }} />
          <PrimaryButton
            label={t('confirmCancel')}
            background={colors.danger}
            onPress={() => {
              cancelBooking(booking.id);
              onClose();
              onCancelled?.();
            }}
            style={{ flex: 1.3 }}
            haptic="medium"
          />
        </View>
      }
    >
      <View style={{ paddingTop: 6 }}>
        <Txt font="bodyBold" size={14}>
          {booking.title}
        </Txt>
        <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
          {booking.subtitle}
        </Txt>

        <View style={styles.quote}>
          <Slab size={10}>{t('refundBreakdown')}</Slab>

          <Row label={t('amountPaid')} value={inr(booking.fare?.total ?? booking.amount)} />
          <Row
            label={t('cancellationCharge')}
            value={quote.penalty > 0 ? `−${inr(quote.penalty)}` : inr(0)}
            tone={quote.penalty > 0 ? 'danger' : undefined}
          />

          <View style={styles.divider} />

          <View style={styles.row}>
            <Txt font="bodyBold" size={13.5}>
              {t('youGetBack')}
            </Txt>
            <Txt font="displayBlack" size={18} color={quote.refund > 0 ? colors.green : colors.textMuted}>
              {inr(quote.refund)}
            </Txt>
          </View>
        </View>

        <Txt size={12} color={colors.textBody} style={{ marginTop: 11, lineHeight: 18 }}>
          {quote.reason}
        </Txt>
        {quote.refund > 0 ? (
          <Txt size={11.5} color={colors.textFaint} style={{ marginTop: 5 }}>
            {t('refundTiming')}
          </Txt>
        ) : null}
      </View>
    </Sheet>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'danger' }) {
  return (
    <View style={[styles.row, { marginTop: 8 }]}>
      <Txt size={12.5} color={colors.textBody} style={{ flex: 1 }}>
        {label}
      </Txt>
      <Txt font="bodyBold" size={12.5} color={tone === 'danger' ? colors.danger : colors.textBody}>
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  quote: {
    marginTop: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.cardXs,
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 11 },
  footer: { flexDirection: 'row', gap: 10 },
});
