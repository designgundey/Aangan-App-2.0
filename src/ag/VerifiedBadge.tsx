import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useI18n } from '@/i18n';

import { AgText } from './primitives';
import { useAg } from './ThemeProvider';

/**
 * The aangan Verified badge (lib/verified.ts says who gets it): a filled tick in the accent with
 * "aangan Verified" beside it, on a light accent pill. `tick` is the tick alone, for tight rows.
 */
export function VerifiedBadge({ tick, testID = 'verified-badge' }: { tick?: boolean; testID?: string }) {
  const { c } = useAg();
  const { t } = useI18n();
  const mark = (
    <View style={[styles.tick, { backgroundColor: c.r }]}>
      <Svg width={10} height={10} viewBox="0 0 24 24" fill="none" stroke={c.onR} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M5 12l5 5 9-10" />
      </Svg>
    </View>
  );
  if (tick) {
    return <View accessible accessibilityRole="image" accessibilityLabel={t('agVerifiedBadge')} testID={testID}>{mark}</View>;
  }
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t('agVerifiedBadge')} testID={testID}
      style={[styles.pill, { backgroundColor: c.rTint }]}>
      {mark}
      <AgText variant="badge" color={c.rInk} numberOfLines={1}>{t('agVerifiedBadge')}</AgText>
    </View>
  );
}

const styles = StyleSheet.create({
  tick: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, paddingLeft: 3, paddingRight: 8, height: 22, borderRadius: 11 },
});
