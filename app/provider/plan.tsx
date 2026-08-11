import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chip, PrimaryButton, Screen, ScreenHeader, Tag, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

/** P3 · PROVIDER YEARLY PLAN */
export default function ProviderPlan() {
  const router = useRouter();
  const { t } = useI18n();
  const { activatePlan, setMode } = useStore();

  const perks = [t('planPerk1'), t('planPerk2'), t('planPerk3'), t('planPerk4')];
  const kinds = [
    `🏠 ${t('roleHomestay').split(' /')[0]}`,
    `🚕 ${t('roleDriver').split(' /')[0]}`,
    `☕ ${t('roleCafe').split(' /')[0]}`,
    `🌿 ${t('roleGuide').split(' /')[0]}`,
  ];

  const join = () => {
    activatePlan();
    setMode('provider');
    router.replace('/(provider)/dashboard');
  };

  return (
    <Screen tone="ink">
      <ScreenHeader tone="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Tag label={t('planTag')} />

        <Txt font="displayBlack" size={32} lineHeight={35} color={colors.cream} style={styles.title}>
          {t('planTitle')}
        </Txt>

        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Txt font="displayBold" size={15} color={colors.cream}>
              {t('planName')}
            </Txt>
            <View style={styles.priceRow}>
              <Txt font="bodySemi" size={15} color={colors.textOnDarkFaint} style={styles.strike}>
                ₹499
              </Txt>
              <Txt font="displayBlack" size={28} color={colors.lime}>
                ₹99
                <Txt font="bodySemi" size={12} color={colors.textOnDarkMuted}>
                  /year
                </Txt>
              </Txt>
            </View>
          </View>

          <View style={styles.perks}>
            {perks.map((p) => (
              <Txt key={p} size={13} color={colors.textOnDarkSoft}>
                ✓ {p}
              </Txt>
            ))}
          </View>
        </View>

        <View style={styles.chips}>
          {kinds.map((k) => (
            <Chip
              key={k}
              label={k}
              background={colors.onDarkFillStrong}
              color={colors.textOnDarkSoft}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton
          label={t('planCta')}
          background={colors.lime}
          color={colors.limeInk}
          haptic="success"
          onPress={join}
        />
        <Txt size={12} color={colors.textOnDarkFaint} center style={{ marginTop: 10 }}>
          {t('planFooter')}
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 26, paddingTop: 16, paddingBottom: 16 },
  title: { marginTop: 14, letterSpacing: -0.7 },
  card: {
    marginTop: 20,
    backgroundColor: colors.greenDeep,
    borderWidth: 1,
    borderColor: colors.limeGlow,
    borderRadius: radius.hero,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  strike: { textDecorationLine: 'line-through' },
  perks: { gap: 9, marginTop: 14 },
  chips: { flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' },
  footer: { paddingHorizontal: 26, paddingBottom: 34, paddingTop: 8 },
});
