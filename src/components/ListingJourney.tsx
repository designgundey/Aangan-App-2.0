import { CheckCircle, CircleDashed } from 'phosphor-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { colors, radius } from '@/theme';

import { Txt } from './Txt';

/**
 * A short guide on My Listings: what a listing is, that a business can have several, and where the
 * host is in that journey. Same steps as the website's provider/dashboard/ListingJourney.tsx.
 */
export function ListingJourney({ count }: { count: number }) {
  const { t } = useI18n();
  const steps = [
    { done: true, title: t('journeyProfile'), body: t('journeyProfileBody') },
    { done: count >= 1, title: t('journeyFirst'), body: t('journeyFirstBody') },
    { done: count >= 2, title: t('journeyMore'), body: t('journeyMoreBody') },
  ];
  const next = steps.findIndex((s) => !s.done);
  return (
    <View style={styles.box} testID="listing-journey">
      <Txt font="bodyBold" size={10.5} color={colors.pine} style={{ letterSpacing: 1.2 }}>
        {t('journeyEyebrow').toUpperCase()}
      </Txt>
      <Txt font="displayBlack" size={18} style={{ marginTop: 3 }}>
        {t('journeyTitle')}
      </Txt>
      <Txt size={12.5} lineHeight={18} color={colors.textMuted} style={{ marginTop: 3 }}>
        {t('journeyLead')}
      </Txt>
      {steps.map((s, i) => (
        <View key={i} style={[styles.step, i === next && styles.stepNext]} testID={`journey-step-${i + 1}`}>
          {s.done ? (
            <CheckCircle size={20} weight="fill" color={colors.button} />
          ) : (
            <CircleDashed size={20} color={colors.textMuted} />
          )}
          <View style={{ flex: 1 }}>
            <Txt font="bodyBold" size={13.5}>
              {s.title}
            </Txt>
            <Txt size={12} lineHeight={17} color={colors.textMuted}>
              {s.body}
            </Txt>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: 16,
    gap: 2,
  },
  step: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    marginTop: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepNext: { borderColor: colors.button, backgroundColor: 'rgba(133,111,64,0.06)' },
});
