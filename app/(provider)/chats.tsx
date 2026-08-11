import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Body, Card, Monogram, Screen, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, gutter } from '@/theme';

/**
 * Chats list. The handoff lists "chat thread UI" under Next Steps, so this
 * screen renders the inbox in the established card style; opening a thread is
 * the next design deliverable.
 */
export default function ProviderChats() {
  const { t } = useI18n();
  const { state } = useStore();

  const threads = [
    {
      id: 'aanya',
      name: 'Aanya Sharma',
      monogram: 'A',
      color: colors.ink,
      last: "We're arriving by the 11 AM train from NJP…",
      time: '9:41 AM',
      unread: true,
    },
    {
      id: 'kabir',
      name: 'Kabir Sen',
      monogram: 'K',
      color: colors.orange,
      last: 'Is the garden room available on the 19th?',
      time: 'Yesterday',
      unread: false,
    },
    {
      id: 'riya',
      name: 'Riya Menon',
      monogram: 'R',
      color: colors.green,
      last: 'Thank you — the momos were unreal 🥟',
      time: 'Last week',
      unread: false,
    },
  ];

  return (
    <Screen>
      <View style={styles.header}>
        <Txt size={12} color={colors.textMuted}>
          {state.provider?.businessName}
        </Txt>
        <Txt font="displayBlack" size={24} style={{ letterSpacing: -0.5 }}>
          {t('navChats')} 💬
        </Txt>
      </View>

      <Body bottomPad={24} contentContainerStyle={{ gap: 10, paddingTop: 14 }}>
        {threads.map((thread) => (
          <Card key={thread.id} style={styles.thread}>
            <Monogram
              letter={thread.monogram}
              size={44}
              corner={16}
              fontSize={16}
              background={thread.color}
              color={colors.cream}
            />
            <View style={{ flex: 1 }}>
              <View style={styles.threadTop}>
                <Txt font="bodyBold" size={13.5} style={{ flex: 1 }}>
                  {thread.name}
                </Txt>
                <Txt size={10.5} color={colors.textFaint}>
                  {thread.time}
                </Txt>
              </View>
              <Txt size={12} color={colors.textMuted} numberOfLines={1} style={{ marginTop: 2 }}>
                {thread.last}
              </Txt>
            </View>
            {thread.unread ? <View style={styles.unread} /> : null}
          </Card>
        ))}
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: gutter, paddingTop: 12 },
  thread: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 15, paddingVertical: 13 },
  threadTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  unread: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green },
});
