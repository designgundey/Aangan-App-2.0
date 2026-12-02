import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AgText, Box, Button, Fold, PageHead } from '@/ag';
import { Body, Screen, ScreenHeader } from '@/components';
import { openWebPath } from '@/components/pages/links';
import { PageFoot } from '@/components/pages/PageFoot';
import { brand, COMPANY, FAQ, PHONE, PHONE_TEL } from '@/content/pages';
import { useI18n } from '@/i18n';

/**
 * FAQ: the website's /faq (pages/Faq.tsx). Common questions from travellers and hosts in
 * sections, each a fold that opens on tap, a link under an answer where the website has one
 * (Refunds, Privacy and Delete Account open the website's policy; List your business opens the
 * host sign-up here), then "Still have a question?" with Call, Email and Contact, and the footer.
 */
export default function FaqScreen() {
  const { t } = useI18n();
  const fail = t('legalOpenFailed');
  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={0} contentContainerStyle={{ gap: 16, paddingTop: 8 }} testID="faq-page">
        <PageHead eyebrow={FAQ.eyebrow} title={FAQ.title} sub={FAQ.lead} />

        {FAQ.sections.map((s, i) => (
          <View key={s.h} style={styles.section} testID={`faq-section-${i}`}>
            <AgText variant="section" accessibilityRole="header" style={styles.h2}>{brand(s.h)}</AgText>
            {s.items.map((item, j) => (
              <Fold key={item.q} title={brand(item.q)} testID={`faq-q-${i}-${j}`}>
                <AgText variant="body" style={styles.answer}>{brand(item.a)}</AgText>
                {item.link ? (
                  <Button size="sm" go label={item.link.label} style={{ alignSelf: 'flex-start' }}
                    onPress={() => openWebPath(item.link!.to, fail)} testID={`faq-link-${i}-${j}`} />
                ) : null}
              </Fold>
            ))}
          </View>
        ))}

        <Box testID="faq-help">
          <AgText variant="boxTitle" accessibilityRole="header">{FAQ.helpTitle}</AgText>
          <AgText variant="small">{FAQ.helpBody}</AgText>
          <View style={styles.row}>
            <Button size="sm" variant="primary" icon="phone" label={t('pgCall')} accessibilityLabel={t('pgCallUs', { phone: PHONE })}
              onPress={() => void Linking.openURL(PHONE_TEL)} testID="faq-call" />
            <Button size="sm" icon="mail" label={t('pgEmail')} accessibilityLabel={t('pgEmailUs', { email: COMPANY.email })}
              onPress={() => void Linking.openURL(`mailto:${COMPANY.email}`)} testID="faq-email" />
            <Button size="sm" go label={t('pgContact')} onPress={() => openWebPath('/contact', fail)} testID="faq-contact" />
          </View>
        </Box>

        <PageFoot />
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, paddingTop: 8 },
  h2: { fontSize: 20, lineHeight: 28 },
  answer: { fontSize: 16, lineHeight: 26 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
