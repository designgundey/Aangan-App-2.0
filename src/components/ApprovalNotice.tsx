import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

import { Txt } from './Txt';
import { Touch } from './ui';

/**
 * Tells a host who has paid but not yet been verified why nobody can see them, and what to do.
 *
 * The server keeps their listings out of the feed and refuses bookings until an admin approves
 * their documents; without this the dashboard just reads "0 requests" and looks broken. Renders
 * nothing once they are approved, or for anyone who is not a provider.
 */
export function ApprovalNotice() {
  const { t } = useI18n();
  const router = useRouter();
  const { state } = useStore();

  if (!state.provider?.approvalPending) return null;

  return (
    <View style={styles.card}>
      <Txt font="bodyBold" size={13.5} color={colors.ink}>
        {t('approvalPendingTitle')}
      </Txt>
      <Txt size={12} lineHeight={18} color={colors.textMuted} style={{ marginTop: 3 }}>
        {t('approvalPendingBody')}
      </Txt>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={t('approvalPendingCta')}
        onPress={() => router.push('/provider/kyc')}
        style={styles.cta}
      >
        <Txt font="bodyBold" size={12} color={colors.cream}>
          {t('approvalPendingCta')}
        </Txt>
      </Touch>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 12,
    padding: 14,
    borderRadius: radius.cardSm,
    borderWidth: 1,
    borderColor: colors.gold,
    backgroundColor: colors.surface,
  },
  cta: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: colors.green,
    borderRadius: radius.chip,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});
