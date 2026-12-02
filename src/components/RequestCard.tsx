import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { useI18n } from '@/i18n';
import { useStore, type Booking } from '@/state/store';
import { button as buttonSize, radius } from '@/theme';

import { Txt } from './Txt';
import { Card, SecondaryButton, Touch } from './ui';
import { payableAmount } from '@/lib/discount';

/** The "needs your action" request card shared by all provider dashboards. */
export function RequestCard({ booking }: { booking: Booking }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { confirmBooking, declineBooking } = useStore();
  const [action, setAction] = useState<'confirm' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // The real guest, as the inbox reports them. This used to fall back to a hardcoded "Aanya S."
  // for every request that came off the server, so a host saw the same invented name on all of them.
  const guestLabel = booking.title.includes('·')
    ? booking.title
    : `${booking.guestName ?? 'Guest'} · ${booking.room ?? booking.title}`;

  const act = async (kind: 'confirm' | 'decline') => {
    if (action) return;
    setError(null);
    setAction(kind);
    try {
      if (kind === 'confirm') await confirmBooking(booking.id);
      else await declineBooking(booking.id);
    } catch (err) {
      setError((err as Error).message || t('contactFailed'));
    } finally {
      setAction(null);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <Txt font="bodyBold" size={14} style={{ flex: 1 }} numberOfLines={1}>
          {guestLabel}
        </Txt>
        <Txt size={11} color={c.inkFaint}>
          {relative(booking.createdAt)}
        </Txt>
      </View>

      <Txt size={12} color={c.inkMuted} style={{ marginTop: 2 }}>
        {booking.dates ?? booking.subtitle} · {booking.guests ?? 2}{' '}
        {t('guests').toLowerCase()}
        {booking.appliedDiscount ? ` · ${booking.appliedDiscount}% Voucher` : ''}
        {' · '}{t('youEarn').toLowerCase()} ₹
        {booking.appliedDiscount
          ? payableAmount(booking.amount, booking.appliedDiscount).toLocaleString('en-IN')
          : booking.amount.toLocaleString('en-IN')}
      </Txt>
      {booking.services?.length ? (
        <Txt size={12} color={c.inkStrong} style={{ marginTop: 3 }} testID={`request-asked-${booking.id}`}>
          Asked for: {booking.services.join(', ')}
        </Txt>
      ) : null}
      {booking.routeName ? (
        <Txt size={12} color={c.inkStrong} style={{ marginTop: 3 }}>Route: {booking.routeName}</Txt>
      ) : null}

      <View style={styles.actions}>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={t('confirm')}
          haptic="success"
          disabled={action !== null}
          onPress={() => void act('confirm')}
          style={styles.confirm}
        >
          {action === 'confirm' ? <ActivityIndicator size="small" color={c.onR} /> : (
            <Txt font="bodyBold" size={buttonSize.small.font} color={c.onR} center>
              {t('confirm')} ✓
            </Txt>
          )}
        </Touch>
        <SecondaryButton
          label={action === 'decline' ? '…' : t('decline')}
          size={buttonSize.small.font}
          disabled={action !== null}
          onPress={() => void act('decline')}
          style={{ width: 86, minHeight: buttonSize.small.height, paddingHorizontal: 8 }}
        />
      </View>
      {error ? (
        <Txt size={11.5} lineHeight={16} color={c.fail} style={{ marginTop: 8 }}>
          {error}
        </Txt>
      ) : null}
    </Card>
  );
}

function relative(at: number): string {
  const mins = Math.round((Date.now() - at) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.round(hrs / 24)} d ago`;
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderLeftWidth: 3,
    borderLeftColor: c.fail,
  },
  top: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 11 },
  confirm: {
    flex: 1,
    backgroundColor: c.r,
    borderRadius: radius.chip,
    minHeight: buttonSize.small.height,
    justifyContent: 'center',
  },
});
