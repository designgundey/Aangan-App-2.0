import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Icon, PageHead, Press, useAg, useAgStyles, type Ag } from '@/ag';
import { Body, Screen, ScreenHeader } from '@/components';
import { LANGUAGE_META, useI18n, type Lang } from '@/i18n';
import { usePickLanguage } from '@/i18n/LanguageSync';

/** The website's order (pages/TouristDashboard.tsx LANG_ORDER): English, Hindi, Nepali, Bengali. */
const LANG_ORDER: Lang[] = ['en', 'hi', 'ne', 'bn'];

/**
 * Account -> Language, as the website's LanguageScreen (/dashboard?s=language): one pill per
 * language in its own script, the current one filled with a tick. The choice is kept on the phone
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
                style={[styles.pill, on && styles.pillOn]} testID={`lang-option-${code}`}>
                <View style={[styles.dot, on && styles.dotOn]}>
                  {on ? <Icon name="check" size={14} color={c.r} /> : null}
                </View>
                <AgText variant="lead" color={on ? c.onR : c.inkStrong}>{LANGUAGE_META[code].nativeName}</AgText>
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
    list: { alignItems: 'flex-start', gap: 8 },
    pill: {
      flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 8, paddingLeft: 16, paddingRight: 18,
      borderRadius: 999, borderWidth: 1, borderColor: c.outline, backgroundColor: c.surface,
    },
    pillOn: { backgroundColor: c.r, borderColor: c.r },
    dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: c.hairline, backgroundColor: c.blush2, alignItems: 'center', justifyContent: 'center' },
    dotOn: { borderColor: c.onR, backgroundColor: c.onR },
  });
