import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AgText, Box, Icon, Press, useAg, useAgStyles, type Ag } from '@/ag';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import { verificationSteps, type Headline } from '@/lib/verificationSteps';
import { myProvider, providerProfile } from '@/api/endpoints';
import type { ProviderProfileDTO } from '@/api/types';
import { callProvider } from '@/lib/contact';
import { prettyPhone } from '@/lib/prettyPhone';
import { isFreeHostType } from '@/lib/prices';
import { useStore } from '@/state/store';

/**
 * Shows a host exactly where their verification is: plan paid, documents sent, team reviewing,
 * live (src/lib/verificationSteps.ts). Laid out like the website's tracker
 * (components/provider/dashboard/VerificationTracker.tsx in NextStepCard.tsx): a ring with n/4,
 * what to do and one line of detail, round buttons to call support and to go, then what the
 * profile still lacks (a link, never in the way: documents can go first, 2026-11-27) and the
 * document the team turned down.
 *
 * Renders nothing once they are approved, or for anyone who is not a provider.
 */
export function ApprovalNotice() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const { state, usingApi } = useStore();
  const [verification, setVerification] = useState<ProviderProfileDTO['verification']>();
  // What the business profile still lacks: shown as a link under the step.
  const [missing, setMissing] = useState<{ key: string; label: string }[]>([]);

  useEffect(() => {
    if (!usingApi || !state.signedIn || !state.provider?.approvalPending) return;
    const controller = new AbortController();
    providerProfile(controller.signal).then(profile => setVerification(profile.verification)).catch(() => {});
    myProvider().then((p) => setMissing(p?.profile_missing ?? [])).catch(() => {});
    return () => controller.abort();
  }, [usingApi, state.signedIn, state.provider?.approvalPending]);

  if (!state.provider?.approvalPending) return null;
  // Do not claim a human review started until the server confirms it. Older backends and a
  // transient profile fetch failure therefore land on the conservative "submitted" step.
  const status = verification?.status ?? 'submitted';
  const { steps, done, total, headline } = verificationSteps(status, state.provider.planActive);
  // On the free start (pay later) the first step is done but nothing was paid.
  const freeStart = (state.provider.planActive && !!state.provider.grace) || isFreeHostType(state.provider.role);
  const titles: Record<Headline, StringKey> = {
    pay: 'verifyTitlePay',
    send: 'verifyTitleSend',
    waiting: 'verifyTitleWaiting',
    reviewing: 'verifyTitleReviewing',
    changes: 'verifyTitleChanges',
    live: 'verifyTitleLive',
  };
  const bodies: Record<Headline, StringKey> = {
    pay: 'verifyBodyPay',
    send: freeStart ? 'kvBodySendFree' : 'kvBodySend',
    waiting: 'kvBodyWaiting',
    reviewing: 'kvBodyReviewing',
    changes: 'verifyBodyChanges',
    live: 'verifyBodyLive',
  };
  // While the team checks, the phone matters more than the general wording.
  const detail = headline === 'reviewing' || headline === 'waiting'
    ? t('kvKeepPhoneBody', { phone: prettyPhone(state.user.phone || t('approvalPhoneMissing')) })
    : t(bodies[headline]);
  const goLabel = t(headline === 'send' ? 'verifyCtaSend' : headline === 'changes' ? 'verifyCtaChanges' : 'approvalPendingCta');
  const canGo = headline !== 'pay';
  const onGo = () => router.push('/provider/kyc');
  const supportPhone = verification?.support_phone;
  // The step the host is on (or the last), for tests and screen readers.
  const current = steps.find((s) => s.state !== 'done') ?? steps[steps.length - 1];

  const R = 20;
  const C = 2 * Math.PI * R;
  const frac = Math.min(1, Math.max(0, done / total));

  return (
    <Box style={styles.card} testID="verification-tracker">
      <View style={styles.row}>
        <View
          style={styles.ring}
          accessibilityRole="progressbar"
          accessibilityLabel={t('kvNextStep')}
          accessibilityValue={{ min: 0, max: total, now: done }}
          testID={`verification-step-${current.key}-${current.state}`}
        >
          <Svg width={48} height={48} viewBox="0 0 48 48" style={styles.ringSvg}>
            <Circle cx={24} cy={24} r={R} stroke={c.hairline} strokeWidth={4} fill="none" />
            <Circle cx={24} cy={24} r={R} stroke={c.r} strokeWidth={4} fill="none" strokeLinecap="round"
              strokeDasharray={`${C} ${C}`} strokeDashoffset={C * (1 - frac)} />
          </Svg>
          <AgText variant="tag" color={c.inkStrong} style={styles.ringFig}>{`${done}/${total}`}</AgText>
        </View>
        <View style={styles.text}>
          {canGo ? (
            <Press accessibilityRole="button" accessibilityLabel={goLabel} onPress={onGo} haptic={false} hitSlop={{ top: 11, bottom: 11 }}>
              <AgText variant="lead" color={c.ink7} numberOfLines={1}>{t(titles[headline])}</AgText>
            </Press>
          ) : (
            <AgText variant="lead" color={c.ink7} numberOfLines={1}>{t(titles[headline])}</AgText>
          )}
          <AgText variant="small" numberOfLines={2}>{detail}</AgText>
        </View>
        <View style={styles.acts}>
          {supportPhone ? (
            <Press
              accessibilityRole="button"
              accessibilityLabel={t('approvalCallSupport')}
              onPress={() => void callProvider(supportPhone, { unavailable: t('contactUnavailable'), failed: t('contactFailed') })}
              style={styles.rowic}
              testID="verification-call-support"
            >
              <Icon name="phone" size={18} color={c.r} />
            </Press>
          ) : null}
          {canGo ? (
            <Press accessibilityRole="button" accessibilityLabel={goLabel} onPress={onGo}
              style={[styles.rowic, styles.rowicGo]} testID="verification-tracker-go">
              <Icon name="arrowne" size={18} color={c.onR} />
            </Press>
          ) : null}
        </View>
      </View>

      {missing.length > 0 && headline !== 'pay' ? (
        <Press accessibilityRole="link" onPress={() => router.push('/provider/profile')} style={styles.missing}
          testID="verification-profile-missing">
          <AgText variant="small" color={c.ink7} style={styles.underline}>
            {missing[0].label}
            {missing.length > 1 ? ` · ${t('kvNMore', { count: missing.length - 1 })}` : ''}
          </AgText>
        </Press>
      ) : null}

      {/* A required document to redo (changes), or an optional one the team turned down: say which and why. */}
      {headline === 'changes' || verification?.action_required ? (
        <Box tone="blush" flat style={styles.action} testID="verification-action">
          <AgText variant="eyebrow">{t('kvActionNeeded')}</AgText>
          {verification?.action_document ? <AgText variant="lead">{verification.action_document}</AgText> : null}
          {verification?.action_message ? (
            <AgText variant="small" color={c.ink7}>{verification.action_message}</AgText>
          ) : null}
        </Box>
      ) : null}
    </Box>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: { marginTop: 12, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0 },
  ring: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  ringSvg: { position: 'absolute', top: 0, left: 0, transform: [{ rotate: '-90deg' }] },
  ringFig: { fontFamily: 'NotoSans_600SemiBold' },
  text: { flex: 1, minWidth: 0, gap: 2 },
  acts: { flexDirection: 'row', gap: 8 },
  rowic: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.outline,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowicGo: { backgroundColor: c.r, borderColor: c.r },
  missing: { minHeight: 44, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  action: { gap: 4, padding: 14 },
});
