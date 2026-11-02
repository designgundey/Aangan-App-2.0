import { router } from 'expo-router';
import { ArrowRight } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { isApiEnabled } from '@/api/client';
import { myProvider } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { colors, radius } from '@/theme';

import { Txt } from './Txt';
import { Touch } from './ui';

/**
 * The host dashboard's way into the business profile (app/provider/profile.tsx), listing what is
 * still needed before approval when anything is — the same card as the website dashboard's.
 */
export function BusinessProfileCard() {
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
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={t('hpOpen')}
      onPress={() => router.push('/provider/profile' as never)}
      style={[styles.card, needs && styles.warn]}
      testID="dashboard-profile-card"
    >
      <View style={{ flex: 1 }}>
        <Txt font="displayBold" size={16} color={colors.ink}>
          {needs ? t('hpRequiredTitle') : t('hpOpen')}
        </Txt>
        {needs ? (
          missing.map((m) => (
            <Txt key={m.key} size={13} lineHeight={19} color={colors.ink} style={{ marginTop: 3 }}>
              • {m.label}
            </Txt>
          ))
        ) : (
          <Txt size={13} lineHeight={19} color={colors.inkSoft} style={{ marginTop: 3 }}>
            {t('hpOpenSub')}
          </Txt>
        )}
      </View>
      <ArrowRight size={18} color={colors.pine} weight="bold" />
    </Touch>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
    padding: 16,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  warn: { borderColor: '#F0B90B', backgroundColor: '#FFF8E1' },
});
