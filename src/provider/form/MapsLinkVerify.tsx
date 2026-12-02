import React, { useState } from 'react';
import { View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { useAg } from '@/ag';
import { SecondaryButton, Slab, Txt } from '@/components';
import { useI18n } from '@/i18n';

import { FormField } from './FormField';

/**
 * The optional "verified" badge: paste a Google Maps link and it is checked straight away, with
 * the answer shown here rather than after a save. Only offered for something already saved,
 * since the server checks the link against it.
 */
export function MapsLinkVerify({ onVerify }: { onVerify: (mapsUrl: string) => Promise<void> }) {
  const { t } = useI18n();
  const { c } = useAg();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verify = async () => {
    if (!url.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onVerify(url.trim());
      setUrl('');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setError((e as Error).message);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Slab style={{ marginTop: 18 }}>{t('verifiedPinTitle')}</Slab>
      <Txt size={12} lineHeight={18} color={c.inkMuted} style={{ marginTop: 6 }}>
        {t('verifyLocationHint')}
      </Txt>
      <FormField
        label={t('verifyLocationField')}
        value={url}
        placeholder={t('verifyLocationPlaceholder')}
        onChange={(v) => {
          setUrl(v);
          setError(null);
        }}
        keyboard="url"
        invalid={error !== null}
      />
      {error ? (
        <Txt size={12.5} lineHeight={18} color={c.fail} style={{ marginTop: 8 }}>
          {error}
        </Txt>
      ) : null}
      <View style={{ marginTop: 10 }}>
        <SecondaryButton
          label={busy ? t('verifyLocationBusy') : t('verifyLocationCta')}
          onPress={() => void verify()}
          disabled={!url.trim() || busy}
        />
      </View>
    </>
  );
}
