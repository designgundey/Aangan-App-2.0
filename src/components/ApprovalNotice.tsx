import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import { verificationSteps, type Headline, type StepKey } from '@/lib/verificationSteps';
import { myProvider, providerProfile } from '@/api/endpoints';
import type { ProviderProfileDTO } from '@/api/types';
import { callProvider } from '@/lib/contact';
import { prettyPhone } from '@/lib/prettyPhone';
import { useStore } from '@/state/store';
import { button as buttonSize, colors, radius, touch } from '@/theme';

import { Txt } from './Txt';
import { ProgressBar, Touch } from './ui';

/**
 * Shows a host exactly where their verification is, instead of leaving them with a vague
 * "awaiting approval" state and an empty booking inbox: plan paid, documents sent, team
 * reviewing, live (src/lib/verificationSteps.ts). The website shows the same tracker
 * (components/provider/dashboard/VerificationTracker.tsx).
 *
 * The server keeps their listings out of the feed and refuses bookings until an admin approves
 * their documents; without this the dashboard just reads "0 requests" and looks broken. Renders
 * nothing once they are approved, or for anyone who is not a provider.
 */
export function ApprovalNotice() {
  const { t } = useI18n();
  const router = useRouter();
  const { state, usingApi } = useStore();
  const [verification, setVerification] = useState<ProviderProfileDTO['verification']>();
  // What the business profile still lacks: documents are refused until it is complete, so the
  // tracker asks for that first (same as the website's VerificationTracker).
  const [missing, setMissing] = useState<{ key: string; label: string }[]>([]);

  useEffect(() => {
    if (!usingApi || !state.signedIn || !state.provider?.approvalPending) return;
    const controller = new AbortController();
    providerProfile(controller.signal).then(profile => setVerification(profile.verification)).catch(() => {});
    myProvider().then((p) => setMissing(p?.profile_missing ?? [])).catch(() => {});
    return () => controller.abort();
  }, [usingApi, state.signedIn, state.provider?.approvalPending]);

  if (!state.provider?.approvalPending) return null;
  const phone = state.user.phone || t('approvalPhoneMissing');
  // Do not claim a human review started until the server confirms it. Older backends and a
  // transient profile fetch failure therefore land on the conservative "submitted" step.
  const status = verification?.status ?? 'submitted';
  const changesRequested = status === 'changes_requested';
  const { steps, done, total, headline } = verificationSteps(status, state.provider.planActive);
  // On the free start (pay later) the first step is done but nothing was paid.
  const freeStart = state.provider.planActive && !!state.provider.grace;
  const stepLabel: Record<StepKey, StringKey> = {
    paid: freeStart ? 'verifyStepFree' : 'verifyStepPaid',
    sent: 'verifyStepSent',
    review: 'verifyStepReview',
    live: 'verifyStepLive',
  };
  const headlineKeys: Record<Headline, [StringKey, StringKey]> = {
    pay: ['verifyTitlePay', 'verifyBodyPay'],
    send: ['verifyTitleSend', freeStart ? 'verifyBodySendFree' : 'verifyBodySend'],
    waiting: ['verifyTitleWaiting', 'verifyBodyWaiting'],
    reviewing: ['verifyTitleReviewing', 'verifyBodyReviewing'],
    changes: ['verifyTitleChanges', 'verifyBodyChanges'],
    live: ['verifyTitleLive', 'verifyBodyLive'],
  };
  const profileFirst = headline === 'send' && missing.length > 0;
  const [titleKey, bodyKey] = profileFirst ? (['verifyTitleProfile', 'verifyBodyProfile'] as [StringKey, StringKey]) : headlineKeys[headline];
  const cta: StringKey = profileFirst ? 'verifyCtaProfile' : headline === 'send' ? 'verifyCtaSend' : headline === 'changes' ? 'verifyCtaChanges' : 'approvalPendingCta';
  return (
    <View style={styles.card} testID="verification-tracker">
      <Txt font="displayBold" size={16} color={colors.ink}>
        {t(titleKey)}
      </Txt>
      <Txt size={12} lineHeight={18} color={colors.textMuted} style={{ marginTop: 5 }}>
        {t(bodyKey)}
      </Txt>
      {profileFirst
        ? missing.map((m) => (
          <Txt key={m.key} font="bodyBold" size={12} lineHeight={18} color={colors.text}>
            • {m.label}
          </Txt>
        ))
        : null}
      <View style={styles.progressHead}>
        <Txt font="bodyBold" size={11.5} color={colors.green}>
          {t('approvalProgress')}
        </Txt>
        <Txt font="bodyBold" size={11.5} color={colors.textMuted}>
          {done}/{total}
        </Txt>
      </View>
      <ProgressBar value={done / total} />
      <View style={styles.steps}>
        {steps.map((step, index) => (
          <View key={step.key} style={styles.step} testID={`verification-step-${step.key}-${step.state}`}>
            <View
              style={[
                styles.dot,
                step.state === 'done' ? styles.dotDone : step.state === 'attention' ? styles.dotAttention : styles.dotWaiting,
              ]}
            >
              <Txt
                font="bodyBold"
                size={10.5}
                color={step.state === 'done' || step.state === 'attention' ? colors.surface : colors.textMuted}
              >
                {step.state === 'done' ? '✓' : step.state === 'attention' ? '!' : String(index + 1)}
              </Txt>
            </View>
            <Txt
              font={step.state === 'current' || step.state === 'attention' ? 'bodyBold' : 'bodyMedium'}
              size={12}
              color={step.state === 'attention' ? colors.danger : step.state === 'current' ? colors.text : colors.textMuted}
            >
              {t(stepLabel[step.key])}
            </Txt>
          </View>
        ))}
      </View>

      {changesRequested ? (
        <View style={styles.actionRequired}>
          <Txt font="bodyBold" size={11.5} color={colors.danger}>{t('approvalActionRequired')}</Txt>
          {verification?.action_document ? (
            <Txt font="bodyBold" size={12} lineHeight={17} color={colors.text} style={{ marginTop: 2 }}>
              {verification.action_document}
            </Txt>
          ) : null}
          {verification?.action_message ? (
            <Txt size={11.5} lineHeight={17} color={colors.textBody} style={{ marginTop: 2 }}>
              {verification.action_message}
            </Txt>
          ) : null}
        </View>
      ) : null}

      <View style={styles.callout}>
        <Txt font="bodyBold" size={11.5} color={colors.green}>
          {t('approvalCallTitle')}
        </Txt>
        <Txt size={11.5} lineHeight={17} color={colors.textBody} style={{ marginTop: 2 }}>
          {t('approvalCallBody', { phone: prettyPhone(phone) })}
        </Txt>
      </View>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={t(cta)}
        onPress={() => router.push(profileFirst ? '/provider/profile' : '/provider/kyc')}
        style={styles.cta}
      >
        <Txt font="bodyBold" size={buttonSize.small.font} color={colors.cream}>
          {t(cta)}
        </Txt>
      </Touch>
      {verification?.support_phone ? (
        <Touch
          accessibilityRole="button"
          accessibilityLabel={t('approvalCallSupport')}
          onPress={() => void callProvider(verification.support_phone, {
            unavailable: t('contactUnavailable'), failed: t('contactFailed'),
          })}
          style={styles.supportCta}
        >
          <Txt font="bodyBold" size={12} color={colors.green}>{t('approvalCallSupport')}</Txt>
        </Touch>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 12,
    padding: 15,
    borderRadius: radius.cardSm,
    borderWidth: 1,
    borderColor: colors.gold,
    backgroundColor: colors.surface,
  },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 15, marginBottom: 7 },
  steps: { gap: 8, marginTop: 13 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.green },
  dotWaiting: { backgroundColor: colors.greenTint, borderWidth: 1, borderColor: colors.borderStrong },
  dotAttention: { backgroundColor: colors.danger },
  callout: {
    marginTop: 14,
    borderRadius: radius.cardXs,
    backgroundColor: colors.greenTint,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  actionRequired: { marginTop: 12, borderRadius: radius.cardXs, backgroundColor: colors.orangeSoft, paddingHorizontal: 11, paddingVertical: 10 },
  cta: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: colors.button,
    borderRadius: radius.chip,
    minHeight: buttonSize.small.height,
    paddingHorizontal: buttonSize.small.padX,
    justifyContent: 'center',
  },
  supportCta: { alignSelf: 'flex-start', marginTop: 10, paddingHorizontal: 6, paddingVertical: 4, minHeight: touch, justifyContent: 'center' },
});
