import Constants from 'expo-constants';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { isApiEnabled } from '@/api/client';
import { getAppVersionPolicy } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { updateStatus } from '@/lib/appVersion';
import { colors } from '@/theme';

import { Txt } from './Txt';
import { PrimaryButton } from './ui';

/**
 * Covers the app with "please update" when this build is older than the server allows.
 *
 * Asked once per launch. Any failure (offline, an old server without the route) leaves the app
 * usable: locking someone out over a check that could not run would be worse than the risk the
 * check guards against.
 */
export function UpdateGate() {
  const { t } = useI18n();
  const [storeUrl, setStoreUrl] = useState<string | null>(null);
  const [required, setRequired] = useState(false);

  useEffect(() => {
    if (!isApiEnabled() || Platform.OS === 'web') return;
    const controller = new AbortController();
    getAppVersionPolicy(controller.signal)
      .then((policy) => {
        if (updateStatus(Constants.expoConfig?.version, policy) !== 'required') return;
        setStoreUrl((Platform.OS === 'ios' ? policy.ios_url : policy.android_url) || null);
        setRequired(true);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  if (!required) return null;

  return (
    <View style={styles.cover} accessibilityViewIsModal>
      <Txt font="displayBlack" size={24} lineHeight={28} center>
        {t('updateRequiredTitle')}
      </Txt>
      <Txt size={14} lineHeight={20} color={colors.textMuted} center style={{ marginTop: 10 }}>
        {t('updateRequiredBody')}
      </Txt>
      {storeUrl ? (
        <View style={{ marginTop: 24, alignSelf: 'stretch' }}>
          <PrimaryButton label={t('updateRequiredCta')} onPress={() => void Linking.openURL(storeUrl).catch(() => {})} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
});
