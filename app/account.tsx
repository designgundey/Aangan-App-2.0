import { useRouter } from 'expo-router';
import React, { useState } from 'react';

import { AgText, Box, Button, FieldError, PageHead, useAg } from '@/ag';
import { Body, Screen, ScreenHeader } from '@/components';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';

/**
 * 14C · DELETE ACCOUNT: the in-app deletion Google Play requires, opened from Delete account at the
 * foot of Profile (app/edit-profile.tsx), as the website's /delete-account page describes it:
 * "go to the Profile tab, scroll to the bottom and tap Delete account. Read the confirmation, which
 * lists exactly what is about to be removed, then tap Delete permanently." This screen is that
 * confirmation; the account goes at once and the app returns home signed out.
 */
export default function AccountScreen() {
  const { c } = useAg();
  const router = useRouter();
  const { t } = useI18n();
  const { deleteAccount } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount();
      router.replace('/(tourist)/home');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={28} contentContainerStyle={{ gap: 16, paddingTop: 8 }} testID="delete-account">
        <PageHead eyebrow={t('agYourAccount')} title={t('deleteAccountTitle')} />
        <Box>
          <AgText variant="lead" color={c.fail}>{t('accountDeleteWarn')}</AgText>
          <AgText variant="body">{t('accountDeleteBody')}</AgText>
          <AgText variant="small">{t('accountDeleteWeb')}</AgText>
          <FieldError>{error}</FieldError>
          <Button variant="stop" block center label={busy ? t('deletingAccount') : t('deleteAccountConfirm')}
            onPress={() => void onDelete()} disabled={busy} testID="delete-account-confirm" />
          <Button variant="text" size="sm" label={t('cancel')} onPress={() => router.back()} disabled={busy}
            style={{ alignSelf: 'center' }} testID="delete-account-cancel" />
        </Box>
      </Body>
    </Screen>
  );
}
