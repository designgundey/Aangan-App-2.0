import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, PageHead, Press, useAg, useAgStyles, type Ag } from '@/ag';
import { Body, Screen, ScreenHeader } from '@/components';
import { LANGUAGE_META, useI18n, type Lang } from '@/i18n';
import { usePickLanguage } from '@/i18n/LanguageSync';

/** The website's order (pages/TouristDashboard.tsx LANG_ORDER): English, Hindi, Nepali, Bengali. */
const LANG_ORDER: Lang[] = ['en', 'hi', 'ne', 'bn'];

/**
 * Account -> Language, as the website's LanguageScreen (/dashboard?s=language): one tile per
 * language in its own script, two to a row, with a radio that fills for the current one. The choice is kept on the phone
 * and, when signed in, on the account (usePickLanguage).
 */
export default function LanguageScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t, lang } = useI18n();
  const pick = usePickLanguage();

  return (
    <Screen>
      <ScreenHeader />
      <Body padded={false} contentContainerStyle={styles.page} testID="language-page">
        <PageHead eyebrow={t('agYourAccount')} title={t('axLanguage')} />
        <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel={t('axLanguage')} testID="language-switcher">
          {LANG_ORDER.map((code) => {
            const on = lang === code;
            return (
              <Press key={code} onPress={() => pick(code)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                accessibilityLabel={`${LANGUAGE_META[code].nativeName}, ${LANGUAGE_META[code].name}`}
                style={[styles.tile, on && { borderColor: c.rInk, backgroundColor: c.rTint }]} testID={`lang-option-${code}`}>
                {/* The radio, top right: a ring, filled when chosen. */}
                <View style={[styles.radio, { borderColor: on ? c.rInk : c.outline }]}>
                  {on ? <View style={[styles.radioDot, { backgroundColor: c.rInk }]} /> : null}
                </View>
                <AgText variant="section" color={c.inkStrong}>{LANGUAGE_META[code].nativeName}</AgText>
                {LANGUAGE_META[code].name !== LANGUAGE_META[code].nativeName ? <AgText variant="small">{LANGUAGE_META[code].name}</AgText> : null}
              </Press>
            );
          })}
        </View>
      </Body>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) =>
  StyleSheet.create({
    page: { gap: 16, paddingTop: 16, paddingBottom: 24, paddingHorizontal: 16 },
    // Two tiles to a row.
    list: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    tile: {
      width: '47%', flexGrow: 1, minHeight: 110, padding: 16, gap: 4, justifyContent: 'flex-end',
      borderRadius: 20, borderWidth: 1.5, borderColor: c.outline, backgroundColor: c.surface,
    },
    radio: { position: 'absolute', top: 14, right: 14, width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    radioDot: { width: 10, height: 10, borderRadius: 5 },
  });
