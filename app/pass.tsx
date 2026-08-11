import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PrimaryButton, Screen, ScreenHeader, Tag, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, formMax, radius } from '@/theme';

/** 08 · TOURIST PASS — ₹12/YEAR */
export default function PassScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { state, buyPass } = useStore();

  const perks = [t('passPerk1'), t('passPerk2'), t('passPerk3'), t('passPerk4')];

  return (
    <Screen tone="ink">
      <ScreenHeader tone="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Tag label={t('passTag')} />

        <Txt
          font="displayBlack"
          size={34}
          lineHeight={37}
          color={colors.cream}
          style={styles.title}
        >
          {t('passTitlePre')}{' '}
          <Txt font="displayBlack" size={34} color={colors.lime}>
            {t('passTitlePrice')}
          </Txt>
        </Txt>

        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Txt font="displayBold" size={15} color={colors.cream}>
              {t('passName')}
            </Txt>
            <Txt font="displayBlack" size={26} color={colors.lime}>
              ₹12
              <Txt font="bodySemi" size={12} color={colors.textOnDarkMuted}>
                /year
              </Txt>
            </Txt>
          </View>

          <View style={styles.perks}>
            {perks.map((p) => (
              <Txt key={p} size={13} color={colors.textOnDarkSoft}>
                ✓ {p}
              </Txt>
            ))}
          </View>
        </View>

        <Txt size={11.5} lineHeight={17} color={colors.textOnDarkFaint} style={{ marginTop: 12 }}>
          {t('passFooter')}
        </Txt>
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton
          label={state.hasPass ? t('passActiveCta') : t('passCta')}
          background={colors.lime}
          color={colors.limeInk}
          haptic="success"
          disabled={state.hasPass}
          onPress={() => {
            buyPass();
            if (router.canGoBack()) router.back();
            else router.replace('/(tourist)/home');
          }}
        />
        <Txt size={12} color={colors.textOnDarkFaint} center style={{ marginTop: 10 }}>
          {t('passBrowseFree')}
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 26,
    paddingTop: 20,
    paddingBottom: 16,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
  title: { marginTop: 14, letterSpacing: -0.7 },
  card: {
    marginTop: 22,
    backgroundColor: colors.greenDeep,
    borderWidth: 1,
    borderColor: colors.limeGlow,
    borderRadius: radius.hero,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  perks: { gap: 9, marginTop: 14 },
  footer: {
    paddingHorizontal: 26,
    paddingBottom: 34,
    paddingTop: 8,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
});
