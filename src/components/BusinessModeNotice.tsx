import { router } from 'expo-router';
import { Storefront } from 'phosphor-react-native/src/icons/Storefront';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Button, useAg } from '@/ag';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';

/**
 * Shown in place of a travelling screen (trips, saved, the pass, the booking steps) while a host is
 * on the business side, as the website's TravellerOnly BusinessModeNotice (.ag-done): switch to
 * Traveller and stay on this screen, or go to the dashboard.
 */
export function BusinessModeNotice() {
  const { t } = useI18n();
  const { c } = useAg();
  const { setMode } = useStore();
  return (
    <View style={[styles.wrap, { backgroundColor: c.page }]} testID="business-mode-gate">
      <View style={[styles.icon, { backgroundColor: c.rTint }]}>
        <Storefront size={32} color={c.r} />
      </View>
      <AgText variant="question" accessibilityRole="header">{t('businessGateTitle')}</AgText>
      <AgText variant="leadText" color={c.ink7} style={{ fontFamily: 'NotoSans_400Regular' }}>{t('businessGateBody')}</AgText>
      <View style={styles.stack}>
        <Button variant="primary" go block label={t('businessGateSwitch')} onPress={() => setMode('tourist')} testID="business-gate-switch" />
        <Button go block label={t('businessGateDashboard')} onPress={() => router.replace('/(provider)/dashboard' as never)} testID="business-gate-dashboard" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'flex-start', justifyContent: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 24 },
  icon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  stack: { alignSelf: 'stretch', gap: 8, marginTop: 4 },
});
