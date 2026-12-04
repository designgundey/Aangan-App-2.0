import { Redirect } from 'expo-router';
import React from 'react';

import { AgText, PageHead } from '@/ag';
import { Body, Screen, ScreenHeader } from '@/components';
import { TravellerPanels } from '@/components/TravellerPanels';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';

/**
 * Account -> Traveller dashboard, its own screen as on the website (/dashboard?s=tdash,
 * TravellerDashScreen): Aangan Points, awards, total travel and feedback. On the business side the
 * root layout covers it with the business-mode notice (lib/audience.ts TRAVELLER_ONLY); signed out,
 * it goes to log in and comes back here.
 */
export default function TravellerDashboardScreen() {
  const { t } = useI18n();
  const { state, usingApi } = useStore();

  if (usingApi && state.sessionChecked && !state.signedIn) {
    return <Redirect href={`/(onboarding)/login?next=${encodeURIComponent('/traveller-dashboard')}` as never} />;
  }

  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={28} contentContainerStyle={{ gap: 16, paddingTop: 8 }} testID="traveller-dashboard">
        <PageHead eyebrow={t('agYourAccount')} title={t('acTdash')} />
        {usingApi && !state.sessionChecked ? <AgText variant="small">{t('pgLoading')}</AgText> : <TravellerPanels />}
      </Body>
    </Screen>
  );
}
