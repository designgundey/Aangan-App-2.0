import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { minutesLeft } from '@/lib/minutesLeft';

import { PageBack } from './chrome';
import { AgText } from './primitives';
import { useAg } from './ThemeProvider';

/** "2 more minutes", "1 more minute", then "Last step" (lib/minutesLeft.ts). */
export function timeLeft(stepsLeft: number, t: ReturnType<typeof useI18n>['t']): string {
  const m = minutesLeft(stepsLeft);
  return m === 0 ? t('wzLastStep') : m === 1 ? t('wzMinLeft') : t('wzMinsLeft', { count: m });
}

/**
 * The top of a step-by-step flow (business sign-up, Plan a trip), in one row: back, "n/total",
 * one short bar filled to this step, and the time left. One component so every flow matches.
 */
export function StepProgress({ total, at, onBack, back = true, testID }: {
  total: number;
  /** This step, from 0. */
  at: number;
  /** Back from here; the router's back when left out. */
  onBack?: () => void;
  /** Off where the screen header already has the back button (booking). */
  back?: boolean;
  testID?: string;
}) {
  const { t } = useI18n();
  const { c } = useAg();
  const label = t('wzStep', { n: at + 1, total });
  return (
    <View style={styles.top} testID={testID}>
      {back ? <PageBack onBack={onBack} /> : null}
      <AgText variant="label" importantForAccessibility="no" accessibilityElementsHidden style={styles.count}>{`${at + 1}/${total}`}</AgText>
      <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 1, max: total, now: at + 1 }}
        style={[styles.track, { backgroundColor: c.hairline }]}>
        <View style={[styles.fill, { width: `${Math.min(100, ((at + 1) / Math.max(1, total)) * 100)}%`, backgroundColor: c.r }]} />
      </View>
      <AgText variant="hint" numberOfLines={1} style={styles.time} testID="wz-time-left">{timeLeft(total - at - 1, t)}</AgText>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  count: { minWidth: 28, fontVariant: ['tabular-nums'] },
  // A short, slightly thicker bar (not the full row): 6 tall, at most 120 wide, the time left beside it.
  track: { width: 120, flexShrink: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  time: { flexShrink: 1 },
});
