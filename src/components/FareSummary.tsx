import React from 'react';
import { StyleSheet, View } from 'react-native';

import { inr, type Fare } from '@/data/search';
import { useI18n } from '@/i18n';
import { colors, radius } from '@/theme';

import { Slab, Txt } from './Txt';
import { Card } from './ui';

/**
 * The fare breakdown. Every line an OTA is expected to itemise — room total,
 * member discount, GST, service fee — plus the split between what is taken now
 * and what is settled at the property.
 */
export function FareSummary({
  fare,
  payMode,
  hasPass,
}: {
  fare: Fare;
  payMode: 'now' | 'atStay';
  hasPass: boolean;
}) {
  const { t } = useI18n();

  return (
    <Card style={styles.card}>
      <Slab size={10}>{t('fareSummary')}</Slab>

      <Line
        label={`${inr(fare.pricePerNight)} × ${fare.nights} ${
          fare.nights === 1 ? t('night') : t('nights')
        } × ${fare.rooms} ${fare.rooms === 1 ? t('roomWord') : t('roomsWord')}`}
        value={inr(fare.base)}
      />

      {fare.roomDiscount > 0 ? (
        <Line
          label={hasPass ? t('passDiscount') : t('discount')}
          value={`−${inr(fare.roomDiscount)}`}
          tone="green"
        />
      ) : null}

      <Line
        label={`${t('gst')} · ${Math.round(fare.taxPct * 100)}%`}
        value={inr(fare.taxes)}
      />

      <Line
        label={t('serviceFee')}
        value={fare.serviceFee === 0 ? t('waived') : inr(fare.serviceFee)}
        tone={fare.serviceFee === 0 ? 'green' : undefined}
      />

      <View style={styles.divider} />

      <View style={styles.row}>
        <Txt font="displayBold" size={14.5}>
          {t('total')}
        </Txt>
        <Txt font="displayBlack" size={20} color={colors.green}>
          {inr(fare.total)}
        </Txt>
      </View>

      <View style={styles.split}>
        <View style={styles.splitRow}>
          <Txt font="bodyBold" size={12.5} color={colors.text}>
            {payMode === 'now' ? t('payingNow') : t('payNowTaxes')}
          </Txt>
          <Txt font="bodyBold" size={12.5} color={colors.text}>
            {inr(fare.payNow)}
          </Txt>
        </View>
        {fare.payAtStay > 0 ? (
          <View style={[styles.splitRow, { marginTop: 4 }]}>
            <Txt size={12} color={colors.textMuted}>
              {t('payAtStay')}
            </Txt>
            <Txt font="bodySemi" size={12} color={colors.textMuted}>
              {inr(fare.payAtStay)}
            </Txt>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

function Line({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'green';
}) {
  return (
    <View style={[styles.row, { marginTop: 8 }]}>
      <Txt size={12.5} color={tone === 'green' ? colors.green : colors.textBody} style={{ flex: 1 }}>
        {label}
      </Txt>
      <Txt font="bodyBold" size={12.5} color={tone === 'green' ? colors.green : colors.textBody}>
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 16, paddingVertical: 15 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 12 },
  split: {
    marginTop: 12,
    backgroundColor: colors.greenTint,
    borderRadius: radius.cardXs,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  splitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
