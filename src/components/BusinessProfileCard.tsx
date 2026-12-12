import { router } from 'expo-router';
import { ArrowRight } from 'phosphor-react-native/src/icons/ArrowRight';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { myProvider } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { radius } from '@/theme';

import { Txt } from './Txt';
import { Touch } from './ui';

/**
 * The host dashboard's way into the business profile (app/provider/profile.tsx), listing what is
 * still needed before approval when anything is — the same card as the website dashboard's.
 */
export function BusinessProfileCard() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const [missing, setMissing] = useState<{ key: string; label: string }[]>([]);

  useEffect(() => {
    if (!isApiEnabled()) return;
    let cancelled = false;
    myProvider()
      .then((p) => !cancelled && setMissing(p?.profile_missing ?? []))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const needs = missing.length > 0;
  const { state } = useStore();
  const live = !!state.provider && !state.provider.approvalPending;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={t('hpOpen')}
      onPress={() => router.push('/provider/profile' as never)}
      style={[styles.card, needs && styles.warn]}
      testID="dashboard-profile-card"
    >
      <View style={{ flex: 1 }}>
        <Txt font="displayBold" size={16} color={c.inkStrong}>
          {needs ? (live ? t('hpCompleteTitle') : t('hpRequiredTitle')) : t('hpOpen')}
        </Txt>
        {needs ? (
          missing.map((m) => (
            <Txt key={m.key} size={13} lineHeight={19} color={c.inkStrong} style={{ marginTop: 3 }}>
              • {m.label}
            </Txt>
          ))
        ) : (
          <Txt size={13} lineHeight={19} color={c.ink7} style={{ marginTop: 3 }}>
            {t('hpOpenSub')}
          </Txt>
        )}
        {/* One link under the text, as on the website (no second arrow on the side). */}
        <View style={styles.cta}>
          <Txt font="bodyBold" size={13} color={c.r}>{t('hpCompleteCta')}</Txt>
          <ArrowRight size={15} color={c.r} weight="bold" />
        </View>
      </View>
    </Touch>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
    padding: 16,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.surface,
  },
  warn: { borderColor: c.pending, backgroundColor: c.pendingBg },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
});
