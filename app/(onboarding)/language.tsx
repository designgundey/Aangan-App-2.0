import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PrimaryButton, Screen, Tag, Touch, Txt } from '@/components';
import { LANGUAGES, LANGUAGE_META, useI18n, type Lang } from '@/i18n';
import { colors, fontFor, fonts, formMax, radius } from '@/theme';

/** 00 · CHOOSE LANGUAGE (FIRST OPEN) */
export default function LanguageScreen() {
  const router = useRouter();
  const { lang, setLang, t } = useI18n();
  const [selected, setSelected] = useState<Lang>(lang);

  return (
    <Screen tone="green">
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Tag label={t('langGreeting')} />
        <Txt font="displayBlack" size={36} lineHeight={38} color={colors.cream} style={styles.title}>
          {t('langTitle')}
        </Txt>
        <Txt size={13} color={colors.textOnDarkMuted} style={{ marginTop: 10 }}>
          {t('langSubtitle')}
        </Txt>

        <View style={styles.list}>
          {LANGUAGES.map((code) => {
            const meta = LANGUAGE_META[code];
            const active = selected === code;
            // Each option renders in its own script, so it can't use the
            // ambient font — resolve per option instead.
            const nameFont = fontFor(fonts.bodyBold, meta.script);
            const subFont = fontFor(fonts.body, meta.script);
            return (
              <Touch
                key={code}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                accessibilityLabel={meta.nativeName}
                onPress={() => {
                  setSelected(code);
                  setLang(code);
                }}
                style={[styles.option, active ? styles.optionActive : styles.optionIdle]}
              >
                <View style={{ flex: 1 }}>
                  <Txt
                    size={16}
                    color={active ? colors.text : colors.cream}
                    style={{ fontFamily: nameFont }}
                  >
                    {meta.nativeName}
                  </Txt>
                  <Txt
                    size={12}
                    color={active ? colors.textMuted : colors.textOnDarkMuted}
                    style={{ fontFamily: subFont, marginTop: 1 }}
                  >
                    {meta.subtitle}
                  </Txt>
                </View>
                {active ? (
                  <View style={styles.check}>
                    <Txt size={12} color={colors.surface}>
                      ✓
                    </Txt>
                  </View>
                ) : null}
              </Touch>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton
          label={`${t('continue')} →`}
          background={colors.lime}
          color={colors.limeInk}
          onPress={() => router.push('/(onboarding)/login')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 28,
    paddingTop: 36,
    paddingBottom: 12,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
  title: { marginTop: 16, letterSpacing: -0.7 },
  list: { marginTop: 24, gap: 11 },
  option: {
    borderRadius: radius.cardSm,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionActive: { backgroundColor: colors.cream },
  optionIdle: { borderWidth: 1.5, borderColor: 'rgba(244,241,231,0.35)' },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: 28,
    paddingBottom: 34,
    paddingTop: 8,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
});
