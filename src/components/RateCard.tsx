import React from 'react';
import { StyleSheet, View } from 'react-native';

import type { RoomRate } from '@/data/content';
import { cancellationLabel, inr, quote } from '@/data/search';
import { useI18n } from '@/i18n';
import { colors, radius } from '@/theme';

import { Slab, Txt } from './Txt';
import { Badge, Touch } from './ui';

/**
 * One bookable rate plan. Shows the per-night price alongside the all-in total
 * for the chosen dates, because the gap between the two is where booking sites
 * lose people's trust.
 */
export function RateCard({
  rate,
  nights,
  rooms,
  hasPass,
  selected,
  onSelect,
}: {
  rate: RoomRate;
  nights: number;
  rooms: number;
  hasPass: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const { t } = useI18n();
  const fare = quote({ rate, nights, rooms, hasPass });

  return (
    <Touch
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${rate.room} — ${rate.plan}`}
      onPress={onSelect}
      style={[styles.card, selected && styles.cardOn]}
    >
      <View style={styles.head}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt font="displayBold" size={14.5}>
            {rate.room}
          </Txt>
          <Txt size={11.5} color={colors.textMuted} style={{ marginTop: 1 }}>
            {rate.plan}
          </Txt>
        </View>
        <View style={[styles.radio, selected && styles.radioOn]}>
          {selected ? <View style={styles.radioDot} /> : null}
        </View>
      </View>

      <Txt size={11.5} color={colors.textFaint} style={{ marginTop: 7 }}>
        {rate.bed} · {rate.sizeSqft} sq ft · {t('sleepsUpTo', { count: rate.maxGuests })}
      </Txt>

      <View style={styles.inclusions}>
        {rate.inclusions.map((inc) => (
          <View key={inc} style={styles.inc}>
            <Txt size={11} color={colors.green}>
              ✓
            </Txt>
            <Txt size={11.5} color={colors.textBody} style={{ flex: 1 }}>
              {inc}
            </Txt>
          </View>
        ))}
      </View>

      <View style={styles.badges}>
        <Badge
          label={cancellationLabel(rate)}
          background={rate.freeCancelHours > 0 ? colors.greenTint : colors.border}
          color={rate.freeCancelHours > 0 ? colors.green : colors.textMuted}
        />
        <Badge
          label={rate.instant ? t('badgeInstant') : t('badgeHostConfirms')}
          background={rate.instant ? colors.orangeSoft : colors.border}
          color={rate.instant ? colors.orangeInk : colors.textMuted}
        />
        {rate.left <= 2 ? (
          <Badge
            label={t('badgeLeft', { count: rate.left })}
            background={colors.orangeSoft}
            color={colors.danger}
          />
        ) : null}
      </View>

      <View style={styles.priceRow}>
        <View style={{ flex: 1 }}>
          <Slab size={9.5}>{t('totalFor', { nights, rooms })}</Slab>
          <Txt font="displayBlack" size={19} style={{ marginTop: 2 }}>
            {inr(fare.total)}
          </Txt>
          <Txt size={11} color={colors.textFaint}>
            {inr(rate.pricePerNight)} {t('perNight')} · {t('inclTaxes')}
          </Txt>
        </View>
        {fare.discount > 0 ? (
          <Badge
            label={t('passSaves', { amount: inr(fare.discount) })}
            background={colors.lime}
            color={colors.limeInk}
          />
        ) : null}
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.cardSm,
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  cardOn: { borderColor: colors.green, backgroundColor: colors.greenTint },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  radio: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  radioOn: { borderColor: colors.green },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.green },
  inclusions: { gap: 4, marginTop: 9 },
  inc: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  badges: { flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
