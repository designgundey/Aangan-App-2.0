import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Box, Button, PageHead, useAg } from '@/ag';
import { Screen, Txt } from '@/components';
import { useI18n } from '@/i18n';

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
  const { c } = useAg();

  return (
    <Screen>
      <View style={styles.centre}>
        <PageHead title={t('notFoundTitle')} />
        <Box>
          <Txt size={40}>🏔️</Txt>
          <Txt size={13.5} lineHeight={20} color={c.inkMuted}>
            {t('notFoundBody')}
          </Txt>
        </Box>
        <View style={styles.actions}>
          <Button variant="primary" block label={t('notFoundHome')} onPress={() => router.replace('/')} />
          {router.canGoBack() ? <Button block label={t('notFoundBack')} onPress={() => router.back()} /> : null}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, justifyContent: 'center', paddingHorizontal: 16, gap: 16 },
  actions: { alignSelf: 'stretch', gap: 10, marginTop: 8 },
});
