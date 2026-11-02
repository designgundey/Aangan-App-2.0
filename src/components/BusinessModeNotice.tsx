import { router } from 'expo-router';
import { Storefront } from 'phosphor-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors } from '@/theme';

import { Txt } from './Txt';
import { PrimaryButton, SecondaryButton } from './ui';

/**
 * Shown in place of a travelling screen while a host is on the business side, as the website's
 * TravellerOnly does: switch to Traveller (and stay on this screen), or back to the dashboard.
 */
export function BusinessModeNotice() {
  const { t } = useI18n();
  const { setMode } = useStore();
  return (
    <View style={styles.wrap} testID="business-mode-gate">
      <View style={styles.icon}>
        <Storefront size={30} color={colors.pine} />
      </View>
      <Txt font="displayBlack" size={24} lineHeight={29} color={colors.ink} center style={{ marginTop: 22 }}>
        {t('businessGateTitle')}
      </Txt>
      <Txt size={15} lineHeight={23} color={colors.inkSoft} center style={{ marginTop: 10 }}>
        {t('businessGateBody')}
      </Txt>
      <PrimaryButton label={t('businessGateSwitch')} arrow onPress={() => setMode('tourist')} style={styles.btn} />
      <SecondaryButton
        label={t('businessGateDashboard')}
        onPress={() => router.replace('/(provider)/dashboard' as never)}
        style={[styles.btn, { marginTop: 10 }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, backgroundColor: colors.bg },
  icon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.mist, alignItems: 'center', justifyContent: 'center' },
  btn: { marginTop: 28, alignSelf: 'stretch' },
});
