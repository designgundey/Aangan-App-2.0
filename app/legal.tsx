import { ArrowUpRight } from 'phosphor-react-native/src/icons/ArrowUpRight';
import { Envelope } from 'phosphor-react-native/src/icons/Envelope';
import { Leaf } from 'phosphor-react-native/src/icons/Leaf';
import { Receipt } from 'phosphor-react-native/src/icons/Receipt';
import { Scroll } from 'phosphor-react-native/src/icons/Scroll';
import { ShieldCheck } from 'phosphor-react-native/src/icons/ShieldCheck';
import { Trash } from 'phosphor-react-native/src/icons/Trash';
import React from 'react';

import { Box, MenuRow, PageHead, useAg } from '@/ag';
import { Body, Screen, ScreenHeader } from '@/components';
import { PageFoot } from '@/components/pages/PageFoot';
import { useI18n, type StringKey } from '@/i18n';
import { openLegal, type LegalDocId } from '@/lib/legal';

/**
 * Policies: the website's /policies (pages/Policies.tsx), one page that lists every policy
 * document. Responsible tourism and Contact are screens in the app (app/responsible.tsx,
 * app/contact.tsx); the Privacy Policy, Terms, Refund Policy and the data-deletion page show the
 * canonical copy from aanganerp.in inside the app (app/policy/[doc].tsx, src/lib/legal.ts).
 *
 * Grievance redressal lives inside the contact document, as the Consumer Protection
 * (E-Commerce) Rules require.
 */
const DOCS: { id: LegalDocId; title: StringKey; note: StringKey; Icon: typeof ShieldCheck; testID: string }[] = [
  { id: 'privacy', title: 'pgDocPrivacy', note: 'pgDocPrivacyNote', Icon: ShieldCheck, testID: 'policies-privacy' },
  { id: 'terms', title: 'pgDocTerms', note: 'pgDocTermsNote', Icon: Scroll, testID: 'policies-terms' },
  { id: 'refunds', title: 'pgDocRefunds', note: 'pgDocRefundsNote', Icon: Receipt, testID: 'policies-refunds' },
  { id: 'responsible', title: 'pgDocResponsible', note: 'pgDocResponsibleNote', Icon: Leaf, testID: 'policies-responsible' },
  { id: 'contact', title: 'pgDocContact', note: 'pgDocContactNote', Icon: Envelope, testID: 'policies-contact' },
  { id: 'delete-account', title: 'pgDocDelete', note: 'pgDocDeleteNote', Icon: Trash, testID: 'policies-delete_account' },
];

export default function LegalScreen() {
  const { t } = useI18n();
  const { c } = useAg();

  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={0} contentContainerStyle={{ gap: 16, paddingTop: 8 }} testID="policies-page">
        <PageHead eyebrow={t('pgPoliciesEyebrow')} title={t('pgPoliciesTitle')} sub={t('pgPoliciesLead')} />
        <Box style={{ paddingVertical: 4 }}>
          {DOCS.map(({ id, title, note, Icon, testID }, i) => (
            <MenuRow
              key={id}
              icon={<Icon size={20} color={c.r} />}
              title={t(title)}
              sub={t(note)}
              right={<ArrowUpRight size={18} color={c.r} />}
              onPress={() => void openLegal(id, t('legalOpenFailed'))}
              last={i === DOCS.length - 1}
              testID={testID}
            />
          ))}
        </Box>
        <PageFoot />
      </Body>
    </Screen>
  );
}
