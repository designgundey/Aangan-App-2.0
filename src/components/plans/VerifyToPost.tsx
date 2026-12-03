import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { AgText, Box, Button, Icon, useAg } from '@/ag';
import { useI18n } from '@/i18n';
import { rupees, usePassPrice } from '@/lib/prices';
import { useStore } from '@/state/store';

/**
 * Anyone can plan a trip; only verified people post one in the Feed (website
 * components/feed/VerifyToPost.tsx). A traveller is verified by the aangan pass, a business by its
 * documents being verified, so a host is pointed at the Business dashboard. While planning, the
 * plan can also be kept private.
 */
export function VerifyToPost({ next, beforeLeave, onKeepPrivate, busy }: {
  /** Where the pass page brings them back to. */
  next: string;
  /** Called before leaving for the pass page. */
  beforeLeave?: () => void;
  onKeepPrivate?: () => void;
  busy?: boolean;
}) {
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const { state } = useStore();
  const pass = usePassPrice(state.user.supportExpiresAt);
  const price = rupees(pass.total);
  const host = state.user.role === 'provider';
  return (
    <Box testID="plan-verify-gate">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="badge" size={16} color={c.r} />
        <AgText variant="eyebrow" style={{ flex: 1 }}>{t('plVerifyH')}</AgText>
      </View>
      <AgText variant="small">{host ? t('plVerifyHost') : t('plVerifyTraveller', { price })}</AgText>
      <View style={{ gap: 8 }}>
        {host ? (
          <Button variant="primary" go block label={t('plVerifyTick')} testID="plan-verify-tick"
            onPress={() => { beforeLeave?.(); router.push('/(provider)/dashboard' as never); }} />
        ) : (
          <Button variant="primary" go block label={t('plVerifyPass', { price })} testID="plan-verify-pass"
            onPress={() => { beforeLeave?.(); router.push(`/pass?next=${encodeURIComponent(next)}` as never); }} />
        )}
        {onKeepPrivate ? (
          <Button block label={t('plKeepPrivate')} onPress={onKeepPrivate} disabled={busy} testID="plan-keep-private" />
        ) : null}
      </View>
    </Box>
  );
}
