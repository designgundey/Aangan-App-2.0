import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { useStore, type Booking } from '@/state/store';
import { radius } from '@/theme';

import { Sheet } from './Sheet';
import { Slab, Txt } from './Txt';
import { PrimaryButton, SecondaryButton } from './ui';
import { useAgStyles, useAg, type Ag } from '@/ag';

/**
 * Cancelling a booking.
 *
 * This used to open on an itemised refund quote — amount paid, cancellation charge, "you get
 * back ₹3,825", "refunded in 5–7 working days" — computed on the device from a fare the device
 * had invented. The platform never held that money: booking is free, and everything else is
 * settled between the traveller and the provider.
 *
 * So the sheet now says the true thing, which is shorter: the host will be told, there is no
 * booking fee to refund, and anything already agreed with the host is theirs to sort out. The cancellation is
 * awaited, and a server that refuses is reported rather than swallowed.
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
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { cancelBooking } = useStore();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await cancelBooking(booking.id);
      onClose();
      onCancelled?.();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  // A driver has no dates to free up, and is not anyone's host.
  const isRide = booking.listingType === 'driver';


  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('cancelTitle')}
      footer={
        <View style={styles.footer}>
          <SecondaryButton label={t('keepBooking')} onPress={onClose} style={{ flex: 1 }} />
          <PrimaryButton
            label={busy ? t('cancelling') : t('confirmCancel')}
            background={c.fail}
            disabled={busy}
            onPress={() => void confirm()}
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
        <Txt size={12} color={c.inkMuted} style={{ marginTop: 2 }}>
          {booking.subtitle}
        </Txt>

        <View style={styles.panel}>
          <Slab size={10}>{t('whatHappensNext')}</Slab>
          <Txt size={12.5} lineHeight={19} color={c.ink7} style={{ marginTop: 7 }}>
            {isRide ? t('cancelDriverTold') : t('cancelHostTold')}
          </Txt>
          <Txt size={12.5} lineHeight={19} color={c.ink7} style={{ marginTop: 6 }}>
            {t('cancelFeeNote')}
          </Txt>
        </View>

        <Txt size={11.5} lineHeight={17} color={c.inkFaint} style={{ marginTop: 10 }}>
          {isRide ? t('cancelDirectNoteRide') : t('cancelDirectNote')}
        </Txt>

        {error ? (
          <Txt size={12} lineHeight={18} color={c.fail} style={{ marginTop: 10 }}>
            {error}
          </Txt>
        ) : null}
      </View>
    </Sheet>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  panel: {
    marginTop: 14,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.cardXs,
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  footer: { flexDirection: 'row', gap: 10 },
});
