import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { rupees, type PriceBreakup as Breakup } from '@/lib/prices';
import { radius } from '@/theme';

import { Txt } from './Txt';
import { useAgStyles, useAg, type Ag } from '@/ag';

/**
 * The lines of a payment before it opens: the plan, pass or fee, 18% GST and the total charged.
 * aangan takes no platform fee; a fee line shows only for an old payment that carried one. `wasBase` shows the usual price struck through
 * beside a launch price. Same as the website's components/PriceBreakup.tsx.
 */
export function PriceBreakup({
  breakup,
  label,
  tone = 'light',
  wasBase,
  style,
}: {
  breakup: Breakup;
  /** What the base price is for, e.g. "Host plan · first year". */
  label: string;
  tone?: 'light' | 'dark';
  /** The usual price, in paise, struck through before the base. */
  wasBase?: number;
  style?: object;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const dark = tone === 'dark';
  const soft = dark ? 'rgba(255,255,255,0.78)' : c.inkMuted;
  const strong = dark ? c.onR : c.inkStrong;
  // The pass: the price already holds the GST, so it is one line and nothing is added on top.
  if (breakup.gst_included) {
    return (
      <View
        style={[styles.box, dark ? styles.dark : styles.light, style]}
        testID="price-breakup"
        accessible
        accessibilityLabel={`${label} ${rupees(breakup.total)}, ${t('priceGstIncluded', { rate: breakup.gst_rate })} ${rupees(breakup.gst)}`}
      >
        <View style={styles.row}>
          <Txt font="bodyBold" size={13.5} color={strong} style={{ flex: 1 }}>
            {label}
          </Txt>
          <Txt font="bodyBold" size={13.5} color={strong} testID="price-total">
            {rupees(breakup.total)}
          </Txt>
        </View>
        <View style={styles.row}>
          <Txt size={12.5} color={soft} style={{ flex: 1 }}>
            {t('priceGstIncluded', { rate: breakup.gst_rate })}
          </Txt>
          <Txt size={12.5} color={soft}>
            {rupees(breakup.gst)}
          </Txt>
        </View>
      </View>
    );
  }
  const rows: [string, number][] = [
    [label, breakup.base],
    [t('priceGst', { rate: breakup.gst_rate }), breakup.gst],
    ...(breakup.platform_fee > 0
      ? ([[t('pricePlatformFee', { rate: breakup.platform_fee_rate }), breakup.platform_fee]] as [string, number][])
      : []),
  ];
  const showWas = !!wasBase && wasBase > breakup.base;
  return (
    <View
      style={[styles.box, dark ? styles.dark : styles.light, style]}
      testID="price-breakup"
      accessible
      accessibilityLabel={`${rows.map(([l, v]) => `${l} ${rupees(v)}`).join(', ')}, ${t('priceTotal')} ${rupees(breakup.total)}`}
    >
      {rows.map(([l, v], i) => (
        <View key={l} style={styles.row}>
          <Txt size={12.5} color={soft} style={{ flex: 1 }}>
            {l}
          </Txt>
          {i === 0 && showWas ? (
            <Txt size={12.5} color={soft} style={styles.was} testID="price-was">
              {rupees(wasBase!)}
            </Txt>
          ) : null}
          <Txt size={12.5} color={strong}>
            {rupees(v)}
          </Txt>
        </View>
      ))}
      <View style={[styles.row, styles.total, { borderTopColor: dark ? 'rgba(255,255,255,0.30)' /* line on a dark panel */ : c.hairline }]}>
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

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  box: { borderRadius: radius.cardXs, borderWidth: 1, padding: 12, gap: 6 },
  light: { backgroundColor: c.surface, borderColor: c.hairline },
  dark: { backgroundColor: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.30)' /* line on a dark panel */ },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  total: { borderTopWidth: 1, paddingTop: 7, marginTop: 2 },
  was: { textDecorationLine: 'line-through' },
});
