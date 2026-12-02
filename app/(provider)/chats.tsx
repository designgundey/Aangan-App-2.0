import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { Body, Card, Monogram, Screen, Touch, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { callProvider, canContact, whatsappProvider } from '@/lib/contact';
import { useStore } from '@/state/store';
import { gutter, radius } from '@/theme';

/**
 * The host's guests, and how to reach each of them.
 *
 * This screen used to render a hardcoded inbox — Aanya asking about the 11 AM train from NJP,
 * Kabir asking about the garden room, an unread dot — for an app with no chat backend and a
 * website with no chat feature. It was a full navigation tab of invented conversation.
 *
 * There is no messaging to build here, and there does not need to be: `GET /api/bookings/provider`
 * already attaches each guest's name and phone, and the way people in the hills actually talk is
 * WhatsApp. So this is the real list — every guest who has booked, newest first, one tap from a
 * call or a message.
 */
export default function ProviderChats() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { state, syncProviderInbox, usingApi } = useStore();

  useEffect(() => {
    if (usingApi && state.signedIn) void syncProviderInbox().catch(() => {});
  }, [usingApi, state.signedIn, syncProviderInbox]);

  // One row per guest rather than per booking: a guest who has stayed three times is one
  // person to talk to, and their most recent booking is the useful context.
  const guests = useMemo(() => {
    const byPhone = new Map<
      string,
      { name: string; phone: string; subject: string; at: number }
    >();
    for (const b of state.providerRequests) {
      const phone = b.guestPhone ?? '';
      if (!canContact(phone)) continue;
      const existing = byPhone.get(phone);
      if (!existing || b.createdAt > existing.at) {
        byPhone.set(phone, {
          name: b.guestName ?? b.providerName,
          phone,
          subject: b.title,
          at: b.createdAt,
        });
      }
    }
    return [...byPhone.values()].sort((a, b) => b.at - a.at);
  }, [state.providerRequests]);

  const labels = { unavailable: t('contactUnavailable'), failed: t('contactFailed') };

  return (
    <Screen>
      <View style={styles.header}>
        <Txt size={12} color={c.inkMuted}>
          {state.provider?.businessName}
        </Txt>
        <Txt font="displayBlack" size={24} style={{ letterSpacing: -0.5 }}>
          {t('navChats')} 💬
        </Txt>
      </View>

      <Body bottomPad={24} contentContainerStyle={{ gap: 10, paddingTop: 14 }}>
        {guests.length === 0 ? (
          <Card style={styles.empty}>
            <Txt size={13} lineHeight={20} color={c.inkMuted} center>
              {t('chatsEmpty')}
            </Txt>
          </Card>
        ) : null}

        {guests.map((guest) => (
          <Card key={guest.phone} style={styles.thread}>
            <Monogram
              letter={(guest.name.trim()[0] ?? 'G').toUpperCase()}
              size={44}
              corner={16}
              fontSize={16}
              background={c.inkStrong}
              color={c.page}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt font="bodyBold" size={13.5} numberOfLines={1}>
                {guest.name}
              </Txt>
              <Txt size={12} color={c.inkMuted} numberOfLines={1} style={{ marginTop: 2 }}>
                {guest.subject}
              </Txt>
            </View>

            <Touch
              accessibilityRole="button"
              accessibilityLabel={`${t('whatsappProvider')} ${guest.name}`}
              haptic="medium"
              onPress={() =>
                void whatsappProvider(
                  guest.phone,
                  t('waMessageHost', { title: guest.subject }),
                  labels
                )
              }
              style={[styles.action, styles.whatsapp]}
            >
              <Txt size={15}>💬</Txt>
            </Touch>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={`${t('callProvider')} ${guest.name}`}
              haptic="medium"
              onPress={() => void callProvider(guest.phone, labels)}
              style={[styles.action, styles.call]}
            >
              <Txt size={15}>📞</Txt>
            </Touch>
          </Card>
        ))}
      </Body>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  header: { paddingHorizontal: gutter, paddingTop: 12 },
  empty: { padding: 22 },
  thread: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
  // 48px, not the 34px the icon buttons elsewhere in the app used.
  action: {
    width: 48,
    height: 48,
    borderRadius: radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // WhatsApp's own brand green.
  whatsapp: { backgroundColor: '#25D366' },
  call: { backgroundColor: c.soft, borderWidth: 1, borderColor: c.warmline },
});
