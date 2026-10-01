import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Body, Card, Screen, ScreenHeader, Slab, Touch, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { legalDisplayUrl, openLegal, type LegalDocId } from '@/lib/legal';
import { colors } from '@/theme';

/**
 * Legal & policies.
 *
 * The app had none of these. The website publishes six documents — terms, privacy, refunds,
 * responsible tourism, about and contact — and none of them were reachable from the phone, which
 * among other things is a Play Store and App Store submission blocker: an app that collects a
 * phone number, a name and KYC documents needs a privacy policy a reviewer can reach.
 *
 * Grievance redressal lives inside the contact document, as the Consumer Protection
 * (E-Commerce) Rules require, so that row is called out rather than buried.
 */

const DOCS: { id: LegalDocId; titleKey: LegalTitleKey; noteKey: LegalNoteKey }[] = [
  { id: 'privacy', titleKey: 'legalPrivacy', noteKey: 'legalPrivacyNote' },
  { id: 'terms', titleKey: 'legalTerms', noteKey: 'legalTermsNote' },
  { id: 'refunds', titleKey: 'legalRefunds', noteKey: 'legalRefundsNote' },
  { id: 'responsible', titleKey: 'legalResponsible', noteKey: 'legalResponsibleNote' },
  { id: 'contact', titleKey: 'legalContact', noteKey: 'legalContactNote' },
  { id: 'about', titleKey: 'legalAbout', noteKey: 'legalAboutNote' },
];

type LegalTitleKey =
  | 'legalPrivacy'
  | 'legalTerms'
  | 'legalRefunds'
  | 'legalResponsible'
  | 'legalContact'
  | 'legalAbout';

type LegalNoteKey =
  | 'legalPrivacyNote'
  | 'legalTermsNote'
  | 'legalRefundsNote'
  | 'legalResponsibleNote'
  | 'legalContactNote'
  | 'legalAboutNote';

export default function LegalScreen() {
  const { t } = useI18n();

  return (
    <Screen>
      <ScreenHeader title={t('legalTitle')} />
      <Body bottomPad={30} contentContainerStyle={{ gap: 10, paddingTop: 8 }}>
        {/* Every policy on one page of the site; the rows below open each document on its own. */}
        <Touch
          accessibilityRole="link"
          accessibilityLabel={legalDisplayUrl('policies')}
          onPress={() => void openLegal('policies', t('legalOpenFailed'))}
        >
          <Card style={[styles.row, styles.officialCard]}>
            <View style={{ flex: 1 }}>
              <Txt font="bodyBold" size={14} color={colors.green}>
                {legalDisplayUrl('policies')}
              </Txt>
              <Txt size={11.5} lineHeight={17} color={colors.textMuted} style={{ marginTop: 2 }}>
                All of aangan's policies for travellers and hosts, in one place
              </Txt>
            </View>
            <Txt size={15} color={colors.green}>
              ↗
            </Txt>
          </Card>
        </Touch>

        <Slab>{t('legalSectionLabel')}</Slab>

        {DOCS.map((doc) => (
          <Touch
            key={doc.id}
            accessibilityRole="link"
            accessibilityLabel={t(doc.titleKey)}
            onPress={() => void openLegal(doc.id, t('legalOpenFailed'))}
          >
            <Card style={styles.row}>
              <View style={{ flex: 1 }}>
                <Txt font="bodySemi" size={14}>
                  {t(doc.titleKey)}
                </Txt>
                <Txt size={11.5} lineHeight={17} color={colors.textMuted} style={{ marginTop: 2 }}>
                  {t(doc.noteKey)}
                </Txt>
              </View>
              <Txt size={15} color={colors.textFaint}>
                ↗
              </Txt>
            </Card>
          </Touch>
        ))}

        <Txt size={11.5} lineHeight={17} color={colors.textFaint} style={{ marginTop: 6 }}>
          {t('legalOpensWeb')}
        </Txt>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    // 60 tall: a comfortable target for a row people reach for rarely and need to hit.
    minHeight: 60,
    paddingVertical: 13,
  },
  officialCard: {
    backgroundColor: colors.mist,
    borderColor: colors.greenTintBorder,
  },
});
