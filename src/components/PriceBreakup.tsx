import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { rupees, type PriceBreakup as Breakup } from '@/lib/prices';
import { colors, radius } from '@/theme';

import { Txt } from './Txt';

/**
 * The lines of a payment before it opens: the plan, pass or fee, 18% GST, the 2% platform fee and
 * the total charged. Same as the website's components/PriceBreakup.tsx.
 */
export function PriceBreakup({
  breakup,
  label,
  tone = 'light',
  style,
}: {
  breakup: Breakup;
  /** What the base price is for, e.g. "Host plan · first year". */
  label: string;
  tone?: 'light' | 'dark';
  style?: object;
}) {
  const { t } = useI18n();
  const dark = tone === 'dark';
  const soft = dark ? colors.textOnDarkMuted : colors.textMuted;
  const strong = dark ? colors.cream : colors.ink;
  const rows: [string, number][] = [
    [label, breakup.base],
    [t('priceGst', { rate: breakup.gst_rate }), breakup.gst],
    [t('pricePlatformFee', { rate: breakup.platform_fee_rate }), breakup.platform_fee],
  ];
  return (
    <View
      style={[styles.box, dark ? styles.dark : styles.light, style]}
      testID="price-breakup"
      accessible
      accessibilityLabel={`${rows.map(([l, v]) => `${l} ${rupees(v)}`).join(', ')}, ${t('priceTotal')} ${rupees(breakup.total)}`}
    >
      {rows.map(([l, v]) => (
        <View key={l} style={styles.row}>
          <Txt size={12.5} color={soft} style={{ flex: 1 }}>
            {l}
          </Txt>
          <Txt size={12.5} color={strong}>
            {rupees(v)}
          </Txt>
        </View>
      ))}
      <View style={[styles.row, styles.total, { borderTopColor: dark ? colors.limeGlow : colors.line }]}>
        <Txt font="bodyBold" size={13.5} color={strong} style={{ flex: 1 }}>
          {t('priceTotal')}
        </Txt>
        <Txt font="bodyBold" size={13.5} color={strong} testID="price-total">
          {rupees(breakup.total)}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.cardXs, borderWidth: 1, padding: 12, gap: 6 },
  light: { backgroundColor: colors.surface, borderColor: colors.line },
  dark: { backgroundColor: 'rgba(255,255,255,0.04)', borderColor: colors.limeGlow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  total: { borderTopWidth: 1, paddingTop: 7, marginTop: 2 },
});
