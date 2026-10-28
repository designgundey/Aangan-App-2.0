import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { PrimaryButton, Screen, SecondaryButton, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { colors } from '@/theme';

/**
 * Where an unknown route lands.
 *
 * Several links are not written in this app: a promotion card's link comes from the server, which
 * only checks that it looks like an in-app path, a notification can point at something since
 * removed, and `next=` return paths and deep links arrive from outside. Without this screen each of
 * those ended on Expo's bare "unmatched route" page with no way out.
 */
export default function NotFound() {
  const router = useRouter();
  const { t } = useI18n();

  return (
    <Screen>
      <View style={styles.centre}>
        <Txt size={40}>🏔️</Txt>
        <Txt font="displayBlack" size={22} center style={{ marginTop: 14 }}>
          {t('notFoundTitle')}
        </Txt>
        <Txt size={13.5} lineHeight={20} color={colors.textMuted} center style={{ marginTop: 8 }}>
          {t('notFoundBody')}
        </Txt>
        <View style={styles.actions}>
          <PrimaryButton label={t('notFoundHome')} onPress={() => router.replace('/')} />
          {router.canGoBack() ? (
            <SecondaryButton label={t('notFoundBack')} onPress={() => router.back()} />
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  actions: { alignSelf: 'stretch', gap: 10, marginTop: 24 },
});
