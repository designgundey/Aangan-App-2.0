import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Button, FieldError, Icon, PageBack, Press, StepBar, useAg, type IconName } from '@/ag';
import type { ProviderRoleId } from '@/data/content';
import { useI18n } from '@/i18n';

import { minutesLeft } from './minutesLeft';

/*
 * The pieces of the host sign-up wizard (app/provider/join.tsx and setup.tsx), laid out as the
 * website's HostWizard (frontend/src/components/provider/onboard/wizard/HostWizard.tsx and
 * styles/screens/onboard.css): one question per screen under a step bar.
 */

/** The business types in the website's order, each with its tile icon. */
export const WIZARD_TYPES: ProviderRoleId[] = ['homestay', 'driver', 'guide', 'cafe', 'shop'];
export const TYPE_ICON: Record<ProviderRoleId, IconName> = { homestay: 'home', driver: 'car', guide: 'trek', cafe: 'cup', shop: 'bag' };

/** .ag-onboard-next: an auto-width accent pill (at least 180 wide) ending in the circled arrow. */
export function NextButton({ label, onPress, disabled, testID }: { label: string; onPress: () => void; disabled?: boolean; testID?: string }) {
  return <Button variant="primary" go label={label} onPress={onPress} disabled={disabled} testID={testID} style={styles.next} />;
}

/** "2 more minutes", "1 more minute", then "Last step" (minutesLeft.ts). */
function timeLeft(stepsLeft: number, t: ReturnType<typeof useI18n>['t']): string {
  const m = minutesLeft(stepsLeft);
  return m === 0 ? t('wzLastStep') : m === 1 ? t('wzMinLeft') : t('wzMinsLeft', { count: m });
}

/**
 * Frame: the step bar, "Step n / total", the question and its small line, then the answers, the
 * step's error (with a way to the step that can fix it) and its button row.
 */
export function WizardFrame({
  total,
  at,
  title,
  sub,
  error,
  fix,
  cta,
  children,
  testID,
  back,
}: {
  total: number;
  at: number;
  title: string;
  sub?: React.ReactNode;
  error?: string | null;
  /** Shown under the error: a text button to the step that can fix it. */
  fix?: { label: string; onPress: () => void } | null;
  cta: React.ReactNode;
  children?: React.ReactNode;
  testID?: string;
  /**
   * Puts the back button, the step lines and "1/6" in one row at the top. `true` goes one step
   * back in the app's history; a function is the screen's own back (setup's previous step).
   */
  back?: true | (() => void);
}) {
  const { t } = useI18n();
  const { c } = useAg();
  const label = t('wzStep', { n: at + 1, total });
  return (
    <View style={styles.frame} testID={testID}>
      {back ? (
        <View style={styles.top}>
          <PageBack onBack={back === true ? undefined : back} />
          <AgText variant="label" importantForAccessibility="no" accessibilityElementsHidden style={styles.count}>{`${at + 1}/${total}`}</AgText>
          {/* One continuous bar, filled to this step. */}
          <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 1, max: total, now: at + 1 }}
            style={[styles.track, { backgroundColor: c.hairline }]}>
            <View style={[styles.fill, { width: `${Math.min(100, ((at + 1) / Math.max(1, total)) * 100)}%`, backgroundColor: c.r }]} />
          </View>
          <AgText variant="hint" numberOfLines={1} testID="wz-time-left">{timeLeft(total - at - 1, t)}</AgText>
        </View>
      ) : (
        <>
          <StepBar total={total} at={at} label={label} />
          <AgText variant="small">{label}</AgText>
        </>
      )}
      <AgText variant="question" accessibilityRole="header">{title}</AgText>
      {sub != null ? <View style={styles.sub}>{typeof sub === 'string' ? <AgText variant="small">{sub}</AgText> : sub}</View> : null}
      {children}
      <FieldError testID="wz-err">{error}</FieldError>
      {error && fix ? (
        <Button variant="text" icon="back" label={fix.label} onPress={fix.onPress} testID="wz-fix" />
      ) : null}
      <View style={styles.ctaRow}>{cta}</View>
    </View>
  );
}

/** .ag-onboard-pchip: a 44 high blush pill (a place match), filled with the accent when `on`. */
export function WizChip({ label, icon, on, onPress, testID, accessibilityLabel }: {
  label: string; icon?: IconName; on?: boolean; onPress: () => void; testID?: string; accessibilityLabel?: string;
}) {
  const { c } = useAg();
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      testID={testID}
      style={[styles.pchip, { backgroundColor: on ? c.r : c.blush, borderColor: on ? c.r : c.blush2 }]}
    >
      {icon ? <Icon name={icon} size={16} color={on ? c.onR : c.r} /> : null}
      <AgText variant="buttonSmall" color={on ? c.onR : c.inkStrong} numberOfLines={1} style={{ flexShrink: 1 }}>{label}</AgText>
    </Press>
  );
}

const styles = StyleSheet.create({
  frame: { gap: 16, paddingTop: 8 },
  // Back, "n/total", the bar, then the time left on the right.
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  count: { minWidth: 28, fontVariant: ['tabular-nums'] },
  track: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2 },
  sub: { marginTop: -6, marginBottom: 6 },
  next: { minWidth: 180, paddingLeft: 28, paddingRight: 8 },
  ctaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 12 },
  pchip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, maxWidth: '100%', paddingHorizontal: 16, borderRadius: 999, borderWidth: 1 },
});
