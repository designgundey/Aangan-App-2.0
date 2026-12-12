import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { AgText } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { Body, Screen } from '@/components';
import type { ProviderRoleId } from '@/data/content';
import { useI18n } from '@/i18n';
import { readHostLink } from '@/lib/hostQuickFill';
import { setupStepsFor } from '@/lib/setupForm';
import { setPendingInvite } from '@/provider/pendingInvite';
import { HelpWhatsApp, useHostSignupInfo } from '@/provider/form/QuickFill';
import { getSetupAgreed, setSetupAgreed } from '@/provider/form/setupDraft';
import { ConsentCheck, TypeTiles } from '@/provider/form/TypeTiles';
import { NextButton, WizardFrame } from '@/provider/form/Wizard';
import { useStore } from '@/state/store';

/**
 * Host sign-up, step 1: what do you want to list? The website's wizard TypeStep
 * (frontend/src/components/provider/onboard/wizard/HostWizard.tsx): the step bar, the question,
 * the free band, the business-type tiles two to a row (an odd last one across), then Next beside
 * Support. The other questions are on /provider/setup.
 */
export default function ProviderJoin() {
  const router = useRouter();
  const { t } = useI18n();
  const { state, setProvider } = useStore();
  // A shortcut link from a poster or a field agent: /provider/join?type=homestay&ref=CODE.
  const params = useLocalSearchParams<{ type?: string; ref?: string }>();
  const link = readHostLink(params);
  const [role, setRole] = useState<ProviderRoleId>(link.type ?? state.provider?.role ?? 'homestay');
  const { grace_bookings } = useHostSignupInfo();
  // I Agree (Terms, Privacy Policy), asked of every host before their details are taken, as on
  // the website's type step. The app's sign-in only says "by verifying you agree", so it is asked here.
  const [agreed, setAgreed] = useState(getSetupAgreed);
  const [err, setErr] = useState('');
  const agree = (on: boolean) => {
    setAgreed(on);
    setSetupAgreed(on);
    if (on) setErr('');
  };
  useEffect(() => {
    if (link.ref) setPendingInvite(link.ref);
  }, [link.ref]);

  const next = () => {
    // Preview builds (no server) skip the I Agree check, like the setup steps; live builds keep it.
    if (!agreed && isApiEnabled()) {
      setErr(t('wzAgreeNeeded'));
      return;
    }
    setProvider({
      role,
      // Examples belong in field placeholders, never in a new provider's saved draft.
      businessName: state.provider?.businessName ?? '',
      // Left empty rather than pre-filled: a made-up UPI id would pass the setup check and send
      // someone else's payouts there, and a made-up street is a wrong address nobody asked for.
      location: state.provider?.location ?? '',
      upi: state.provider?.upi ?? '',
      planActive: state.provider?.planActive ?? false,
    });
    router.push('/provider/setup');
  };

  const steps = setupStepsFor(role);

  return (
    <Screen>
      <Body contentContainerStyle={styles.page}>
        <WizardFrame
          back
          total={steps.length}
          at={0}
          title={t('wzWhat')}
          error={err}
          testID="wz-step-type"
          sub={
            <AgText variant="small">
              {t('wzOneList')}{' '}
              <AgText variant="small" testID="wz-free-band">
                {/* One sentence for every type: switching the type must not move the tiles. */}
                {t('wzFreeAll', { count: grace_bookings })}
              </AgText>
            </AgText>
          }
          cta={
            <>
              <NextButton label={t('wzNext')} onPress={next} testID="wz-next" />
              <HelpWhatsApp type={role} name={state.user.name} phone={state.user.phone} />
            </>
          }
        >
          <TypeTiles role={role} onPick={setRole} />
          <ConsentCheck checked={agreed} onChange={agree} />
        </WizardFrame>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 8 },
});
