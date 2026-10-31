import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { providerProfile } from '@/api/endpoints';
import type { ProviderProfileDTO } from '@/api/types';
import { callProvider } from '@/lib/contact';
import { useStore } from '@/state/store';
import { button as buttonSize, colors, radius } from '@/theme';

import { Txt } from './Txt';
import { ProgressBar, Touch } from './ui';

/**
 * Shows a host exactly where their verification is, instead of leaving them with a vague
 * "awaiting approval" state and an empty booking inbox.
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

  useEffect(() => {
    if (!usingApi || !state.signedIn || !state.provider?.approvalPending) return;
    const controller = new AbortController();
    providerProfile(controller.signal).then(profile => setVerification(profile.verification)).catch(() => {});
    return () => controller.abort();
  }, [usingApi, state.signedIn, state.provider?.approvalPending]);

  if (!state.provider?.approvalPending) return null;

  const phone = state.user.phone || t('approvalPhoneMissing');
  // Do not claim a human review started until the server confirms it. Older backends and a
  // transient profile fetch failure therefore land on the conservative "submitted" step.
  const status = verification?.status ?? 'submitted';
  const reviewStarted = status === 'in_review';
  const changesRequested = status === 'changes_requested';
  const completed = reviewStarted ? 2 : 1;
  const steps = [
    { key: 'submitted', title: t('approvalStepSubmitted'), done: status !== 'not_ready', current: status === 'submitted' },
    { key: 'review', title: t('approvalStepReview'), done: reviewStarted, current: reviewStarted },
    { key: 'live', title: t('approvalStepLive'), done: false },
  ];

  return (
    <View style={styles.card}>
      <Txt font="displayBold" size={16} color={colors.ink}>
        {t('approvalPendingTitle')}
      </Txt>
      <Txt size={12} lineHeight={18} color={colors.textMuted} style={{ marginTop: 5 }}>
        {t('approvalPendingBody')}
      </Txt>

      <View style={styles.progressHead}>
        <Txt font="bodyBold" size={11.5} color={colors.green}>
          {t('approvalProgress')}
        </Txt>
        <Txt font="bodyBold" size={11.5} color={colors.textMuted}>
          {completed}/3
        </Txt>
      </View>
      <ProgressBar value={completed / 3} />

      <View style={styles.steps}>
        {steps.map((step, index) => (
          <View key={step.key} style={styles.step}>
            <View style={[styles.dot, step.done ? styles.dotDone : styles.dotWaiting]}>
              <Txt font="bodyBold" size={10.5} color={step.done ? colors.surface : colors.textMuted}>
                {step.done ? '✓' : String(index + 1)}
              </Txt>
            </View>
            <Txt
              font={step.current ? 'bodyBold' : 'bodyMedium'}
              size={12}
              color={step.current ? colors.text : colors.textMuted}
            >
              {step.title}
            </Txt>
          </View>
        ))}
      </View>

      {changesRequested ? (
        <View style={styles.actionRequired}>
          <Txt font="bodyBold" size={11.5} color={colors.danger}>{t('approvalActionRequired')}</Txt>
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
          {t('approvalCallBody', { phone })}
        </Txt>
      </View>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={t('approvalPendingCta')}
        onPress={() => router.push('/provider/kyc')}
        style={styles.cta}
      >
        <Txt font="bodyBold" size={buttonSize.small.font} color={colors.cream}>
          {t('approvalPendingCta')}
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
  supportCta: { alignSelf: 'flex-start', marginTop: 10, paddingHorizontal: 6, paddingVertical: 4 },
});
