import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AgText, Box, Icon, Press, useAg, useAgStyles, type Ag } from '@/ag';
import { useI18n } from '@/i18n';

/**
 * The dashboard's "Next step" card in two lines, as the website's
 * components/provider/dashboard/NextStepCard.tsx: a ring with how far along the host is (a
 * percent), what to do and one line of detail, then a round go button. The title is also the go
 * button, so the action keeps its words even though the round button has none.
 */
export function NextStepCard({ percent, title, detail, goLabel, onGo, testID }: {
  percent?: number;
  title: string;
  detail?: string;
  goLabel?: string;
  onGo?: () => void;
  testID?: string;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const R = 20;
  const C = 2 * Math.PI * R;
  const frac = percent != null ? Math.min(1, Math.max(0, percent / 100)) : null;
  return (
    <Box style={styles.card} testID={testID}>
      <View style={styles.row}>
        <View style={styles.ring} accessibilityRole="progressbar" accessibilityLabel={t('hdNext')}
          accessibilityValue={frac != null ? { min: 0, max: 100, now: Math.round(percent!) } : undefined}>
          {frac != null ? (
            <>
              <Svg width={48} height={48} viewBox="0 0 48 48" style={styles.ringSvg}>
                <Circle cx={24} cy={24} r={R} stroke={c.hairline} strokeWidth={4} fill="none" />
                <Circle cx={24} cy={24} r={R} stroke={c.r} strokeWidth={4} fill="none" strokeLinecap="round"
                  strokeDasharray={`${C} ${C}`} strokeDashoffset={C * (1 - frac)} />
              </Svg>
              <AgText variant="tag" color={c.inkStrong} style={styles.ringFig}>{`${Math.round(percent!)}%`}</AgText>
            </>
          ) : (
            <Icon name="plus" size={20} color={c.r} />
          )}
        </View>
        <View style={styles.text}>
          {onGo ? (
            <Press accessibilityRole="button" accessibilityLabel={goLabel ?? title} onPress={onGo} haptic={false} hitSlop={{ top: 11, bottom: 11 }}>
              <AgText variant="lead" color={c.ink7} numberOfLines={1}>{title}</AgText>
            </Press>
          ) : (
            <AgText variant="lead" color={c.ink7} numberOfLines={1}>{title}</AgText>
          )}
          {detail ? <AgText variant="small" numberOfLines={2}>{detail}</AgText> : null}
        </View>
        {onGo ? (
          <Press accessibilityRole="button" accessibilityLabel={goLabel ?? title} onPress={onGo}
            style={[styles.rowic, { backgroundColor: c.r, borderColor: c.r }]} testID={testID ? `${testID}-go` : undefined}>
            <Icon name="arrowne" size={18} color={c.onR} />
          </Press>
        ) : null}
      </View>
    </Box>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0 },
  ring: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  ringSvg: { position: 'absolute', top: 0, left: 0, transform: [{ rotate: '-90deg' }] },
  ringFig: { fontFamily: 'NotoSans_600SemiBold' },
  text: { flex: 1, minWidth: 0, gap: 2 },
  rowic: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.outline,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
