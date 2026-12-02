import React from 'react';

import { Body, Screen, ScreenHeader } from '@/components';
import { LegalDocView } from '@/components/pages/LegalDocView';
import { PageFoot } from '@/components/pages/PageFoot';
import { CONTACT } from '@/content/pages';

/**
 * Contact Us: the website's /contact (pages/Contact.tsx → LegalDocument ns="contact"), drawn in the
 * app: general enquiries, what to include, businesses, refunds, grievance redressal with the
 * officer's card, reporting, privacy. Ends with the site footer, as the website's page does.
 */
export default function ContactScreen() {
  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={0} contentContainerStyle={{ gap: 16, paddingTop: 8 }}>
        <LegalDocView doc={CONTACT} testID="contact-page" />
        <PageFoot />
      </Body>
    </Screen>
  );
}
