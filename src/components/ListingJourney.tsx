import { CheckCircle } from 'phosphor-react-native/src/icons/CheckCircle';
import { CircleDashed } from 'phosphor-react-native/src/icons/CircleDashed';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { useI18n } from '@/i18n';
import { radius } from '@/theme';

import { Txt } from './Txt';

/**
 * A short guide on My Listings: what a listing is, that a business can have several, and where the
 * host is in that journey. Same steps as the website's provider/dashboard/ListingJourney.tsx.
 */
export function ListingJourney({ count }: { count: number }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const steps = [
    { done: true, title: t('journeyProfile'), body: t('journeyProfileBody') },
    { done: count >= 1, title: t('journeyFirst'), body: t('journeyFirstBody') },
    { done: count >= 2, title: t('journeyMore'), body: t('journeyMoreBody') },
  ];
  const next = steps.findIndex((s) => !s.done);
  return (
    <View style={styles.box} testID="listing-journey">
      <Txt font="bodyBold" size={10.5} color={c.r} style={{ letterSpacing: 1.2 }}>
        {t('journeyEyebrow').toUpperCase()}
      </Txt>
      <Txt font="displayBlack" size={18} style={{ marginTop: 3 }}>
        {t('journeyTitle')}
      </Txt>
      <Txt size={12.5} lineHeight={18} color={c.inkMuted} style={{ marginTop: 3 }}>
        {t('journeyLead')}
      </Txt>
      {steps.map((s, i) => (
        <View key={i} style={[styles.step, i === next && styles.stepNext]} testID={`journey-step-${i + 1}`}>
          {s.done ? (
            <CheckCircle size={20} weight="fill" color={c.r} />
          ) : (
            <CircleDashed size={20} color={c.inkMuted} />
          )}
          <View style={{ flex: 1 }}>
            <Txt font="bodyBold" size={13.5}>
              {s.title}
            </Txt>
            <Txt size={12} lineHeight={17} color={c.inkMuted}>
              {s.body}
            </Txt>
          </View>
        </View>
      ))}
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  box: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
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
    borderColor: c.hairline,
  },
  stepNext: { borderColor: c.r, backgroundColor: c.rTint },
});
