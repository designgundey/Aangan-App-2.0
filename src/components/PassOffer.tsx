import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useI18n } from '@/i18n';
import { rupees, usePrice } from '@/lib/prices';
import { colors } from '@/theme';

import { Txt } from './Txt';

/**
 * The aangan pass card (pricing cards, 2026-11-08): ₹1 for the first year, then ₹12 a year, GST
 * included, so that is exactly what the traveller pays. Someone who has held a pass before sees
 * the ₹12 yearly price. Same as the website's components/PassOffer.tsx.
 */
export function PassOffer({ renewing, compact = false, style }: {
  /** Has held a pass before: the price is ₹12 a year. */
  renewing: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useI18n();
  const first = usePrice('platform_support');
  const yearly = usePrice('platform_support_renewal');
  return (
    <View style={style} testID="pass-offer">
      {compact ? null : (
        <Txt font="displayBold" size={16} color={colors.ink}>
          {t('passCardTitle')}
        </Txt>
      )}
      <Txt
        font="displayBlack"
        size={compact ? 19 : 28}
        lineHeight={compact ? 24 : 33}
        color={colors.button}
        style={compact ? undefined : styles.gap4}
        testID="pass-offer-price"
      >
        {renewing ? t('passCardYearly', { price: rupees(yearly.total) }) : t('passCardFirstYear', { price: rupees(first.total) })}
      </Txt>
      <Txt size={13.5} lineHeight={19} color={colors.inkSoft} style={styles.gap4}>
        {renewing ? t('passCardBilled') : t('passCardThen', { price: rupees(yearly.total) })}
      </Txt>
      <Txt size={13.5} lineHeight={19} color={colors.ink} style={styles.gap12}>
        {t('passCardWhat')}
      </Txt>
      <Txt font="bodyBold" size={13.5} lineHeight={19} color={colors.ink} style={styles.gap8}>
        {t('passCardNoHidden')}
      </Txt>
      <Txt size={13.5} lineHeight={19} color={colors.ink} style={styles.gap4}>
        {t('passCardPayHost')}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  gap4: { marginTop: 4 },
  gap8: { marginTop: 8 },
  gap12: { marginTop: 12 },
});
