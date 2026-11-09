import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Body, Card, Screen, ScreenHeader, Touch, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { useStore, type AppNotification } from '@/state/store';
import { colors, gutter, touch } from '@/theme';
import { relativeTime } from '@/lib/relativeTime';
import { notificationTarget } from '@/lib/notificationLink';
import { useAudience } from '@/lib/audience';

/** 13 · NOTIFICATIONS */
export default function NotificationsScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { state, markAllRead, markRead, syncNotifications } = useStore();
  const { side } = useAudience();

  /** Where a notification leads (lib/notificationLink.ts). Nothing to point at just marks it read. */
  const open = (n: AppNotification) => {
    if (n.unread) markRead(n.id);
    const target = notificationTarget(n, {
      bookings: state.bookings,
      isHost: !!state.provider,
      businessSide: side === 'business',
    });
    if (target?.type === 'url') void Linking.openURL(target.url).catch(() => {});
    else if (target && target.path !== '/notifications') router.push(target.path as never);
  };

  // The feed is written server-side, so opening it is the moment to fetch what happened while
  // the app was closed.
  useEffect(() => {
    void syncNotifications().catch(() => {});
  }, [syncNotifications]);

  return (
    <Screen>
      <ScreenHeader />
      <View style={styles.header}>
        <Txt font="displayBlack" size={24} style={{ letterSpacing: -0.5, flex: 1 }}>
          {t('activityTitle')}
        </Txt>
        <Touch accessibilityRole="button" onPress={markAllRead} style={{ minHeight: touch, justifyContent: 'center' }}>
          <Txt font="bodySemi" size={12} color={colors.green}>
            {t('markAllRead')}
          </Txt>
        </Touch>
      </View>

      <Body bottomPad={30} contentContainerStyle={{ gap: 10, paddingTop: 14 }}>
        {state.notifications.length === 0 ? (
          <Txt size={13} color={colors.textMuted} center style={{ paddingVertical: 40 }}>
            {t('notifEmpty')}
          </Txt>
        ) : (
          state.notifications.map((n) => (
            <Touch
              key={n.id}
              accessibilityRole="button"
              onPress={() => open(n)}
            >
            <Card
              style={[
                styles.item,
                n.accent && { borderLeftWidth: 3, borderLeftColor: colors.green },
              ]}
            >
              <View
                style={[
                  styles.icon,
                  {
                    backgroundColor:
                      n.iconTone === 'orange' ? colors.orangeSoft : colors.greenTint,
                  },
                ]}
              >
                <Txt size={16}>{n.icon}</Txt>
              </View>
              <View style={{ flex: 1 }}>
                <Txt font="bodyBold" size={13}>
                  {n.title}
                </Txt>
                <Txt size={11.5} color={colors.textMuted} style={{ marginTop: 2 }}>
                  {n.body}
                </Txt>
                <Txt size={10.5} color={colors.textFaint} style={{ marginTop: 3 }}>
                  {relativeTime(n.at)}
                </Txt>
              </View>
              {n.unread ? <View style={styles.unread} /> : null}
            </Card>
            </Touch>
          ))
        )}
      </Body>
    </Screen>
  );
}


const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    paddingHorizontal: gutter,
    paddingTop: 6,
  },
  item: { flexDirection: 'row', gap: 12, paddingHorizontal: 15, paddingVertical: 13 },
  icon: { width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  unread: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green, marginTop: 4 },
});
