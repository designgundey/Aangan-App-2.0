import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useI18n } from '@/i18n';

import { AgText } from './primitives';

/**
 * The aangan Verified badge (lib/verified.ts says who gets it): a green pill with white text and a
 * white tick, the same in light and dark mode (white on VERIFIED_GREEN is 5.3:1). It stands apart from
 * the accent so it always reads as a trust mark.
 * `tick` is the tick alone, for tight rows.
 */
export function VerifiedBadge({ tick, testID = 'verified-badge' }: { tick?: boolean; testID?: string }) {
  const { t } = useI18n();
  const mark = (
    <View style={[styles.tick, { backgroundColor: tick ? VERIFIED_GREEN : '#FFFFFF' }]}>
      <Svg width={11} height={11} viewBox="0 0 24 24" fill="none" stroke={tick ? '#FFFFFF' : VERIFIED_GREEN} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M5 12l5 5 9-10" />
      </Svg>
    </View>
  );
  if (tick) {
    return <View accessible accessibilityRole="image" accessibilityLabel={t('agVerifiedBadge')} testID={testID}>{mark}</View>;
  }
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t('agVerifiedBadge')} testID={testID}
      style={[styles.pill, { backgroundColor: VERIFIED_GREEN }]}>
      {mark}
      <AgText color="#FFFFFF" numberOfLines={1} style={styles.label}>{t('agVerifiedBadge')}</AgText>
    </View>
  );
}

/** The trust-mark green. */
export const VERIFIED_GREEN = '#1E7B3A';

const styles = StyleSheet.create({
  tick: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  // Prominent: 26 tall, semibold 12, so it reads at a glance on a card.
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingLeft: 4, paddingRight: 10, height: 26, borderRadius: 13 },
  label: { fontFamily: 'NotoSans_600SemiBold', fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
});
