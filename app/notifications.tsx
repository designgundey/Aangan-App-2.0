import { useRouter } from 'expo-router';
import { Checks } from 'phosphor-react-native/src/icons/Checks';
import React, { useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, Switch, View } from 'react-native';

import { AgText, Box, Button, Icon, IconButton, MenuIcon, PageHead, Press, useAg, useAgStyles, type Ag } from '@/ag';
import { Body, Screen, ScreenHeader, useToast } from '@/components';
import { useI18n } from '@/i18n';
import { useStore, type AppNotification } from '@/state/store';
import { relativeTime } from '@/lib/relativeTime';
import { isBookingNote, noteTone, notificationTarget } from '@/lib/notificationLink';
import { useAudience } from '@/lib/audience';
import { pushState, turnOffPush, turnOnPush, type PushState } from '@/notifications/push';

/**
 * 13 · NOTIFICATIONS, as the website's pages/Notifications.tsx: Mark all read (only while something
 * is unread) and Clear all over the list; each notice with its icon, a dot (unread, or the booking's
 * outcome colour), an arrow when tapping opens something, and a ✕ to clear it. Signed out: the empty
 * box with Log in. The website's browser-push card (PushCard) is this phone's push on/off here.
 */
export default function NotificationsScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const { state, usingApi, markAllRead, markRead, clearNotification, clearAllNotifications, syncNotifications } = useStore();
  const { side } = useAudience();
  const signedOut = usingApi && !state.signedIn;

  const targetOf = (n: AppNotification) => {
    const target = notificationTarget(n, {
      bookings: state.bookings,
      isHost: !!state.provider,
      businessSide: side === 'business',
    });
    // A message that only points back at this list opens nothing.
    return target?.type === 'route' && target.path === '/notifications' ? null : target;
  };

  /** Where a notification leads (lib/notificationLink.ts). Nothing to point at just marks it read. */
  const open = (n: AppNotification) => {
    if (n.unread) markRead(n.id);
    const target = targetOf(n);
    if (target?.type === 'url') void Linking.openURL(target.url).catch(() => {});
    else if (target) router.push(target.path as never);
  };

  const clearAll = () => {
    clearAllNotifications().catch(() => toast.error(t('acClearFailed')));
  };

  // The feed is written server-side, so opening it is the moment to fetch what happened while
  // the app was closed.
  useEffect(() => {
    void syncNotifications().catch(() => {});
  }, [syncNotifications]);

  const items = state.notifications;
  const unread = items.some((n) => n.unread);
  const dot = { ok: c.ok, pending: c.pending, fail: c.fail };

  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={30} contentContainerStyle={{ gap: 16, paddingTop: 8 }}>
        <PageHead eyebrow={t('agUpdates')} title={t('activityTitle')} />

        {signedOut ? (
          // Signed out: the empty box, with a quiet way to log in.
          <Box style={styles.empty} testID="notes-guest">
            <Icon name="bell" size={24} color={c.ink7} />
            <AgText variant="body" color={c.ink7} style={styles.center}>{t('acNotesNone')}</AgText>
            <Button variant="text" size="sm" label={t('agLogin')} testID="notes-login"
              onPress={() => router.push(`/(onboarding)/login?next=${encodeURIComponent('/notifications')}` as never)} />
          </Box>
        ) : (
          <>
            <PushCard />
            {items.length ? (
              <View style={styles.actions}>
                {unread ? (
                  <Button size="sm" icon={<Checks size={18} color={c.r} />} label={t('markAllRead')} onPress={markAllRead} testID="notes-read-all" />
                ) : null}
                <Button size="sm" variant="text" icon="close" label={t('acClearAll')} onPress={clearAll} testID="notes-clear-all" />
              </View>
            ) : null}

            {items.length === 0 ? (
              <Box style={styles.empty} testID="notes-empty">
                <Icon name="bell" size={24} color={c.ink7} />
                <AgText variant="body" color={c.ink7} style={styles.center}>{t('acNotesEmpty')}</AgText>
              </Box>
            ) : (
              <Box style={{ gap: 0, paddingVertical: 4 }} testID="notes-list">
                {items.map((n, i) => {
                  const tone = noteTone(n.kind);
                  const goes = !!targetOf(n);
                  return (
                    <View key={n.id} style={[styles.row, i < items.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.warmline }]}>
                      <Press accessibilityRole="button" onPress={() => open(n)} style={styles.rowMain} testID={`note-${n.id}`}>
                        <MenuIcon icon={n.kind === 'announcement' ? 'news' : isBookingNote(n.kind) ? 't_trip' : 'bell'} />
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          <AgText variant="lead" style={n.unread ? null : { fontFamily: 'NotoSans_400Regular' }}>{n.title}</AgText>
                          {n.body ? <AgText variant="small">{n.body}</AgText> : null}
                          <AgText variant="small" color={c.inkFaint} style={{ fontSize: 12 }}>{relativeTime(n.at)}</AgText>
                        </View>
                        {/* The unread dot, and under it an arrow when tapping opens something. Booking
                            notices keep their outcome colour once read. */}
                        <View style={styles.side}>
                          {n.unread || tone ? (
                            <View
                              style={[styles.dot, { backgroundColor: tone ? dot[tone] : c.r }]}
                              accessible={n.unread}
                              accessibilityLabel={n.unread ? t('acUnread') : undefined}
                              importantForAccessibility={n.unread ? 'yes' : 'no-hide-descendants'}
                            />
                          ) : null}
                          {goes ? <Icon name="arrowne" size={16} color={c.inkMuted} /> : null}
                        </View>
                      </Press>
                      <View style={{ paddingTop: 10, paddingRight: 4 }}>
                        <IconButton label={t('acClearOne')} icon="close" small onPress={() => clearNotification(n.id)} testID={`note-clear-${n.id}`} />
                      </View>
                    </View>
                  );
                })}
              </Box>
            )}
          </>
        )}
      </Body>
    </Screen>
  );
}

/**
 * The website's PushCard, compact: one row with the bell, what push is doing on this phone and a
 * switch. Turning it on asks the phone and registers it with the server; off removes it and is
 * remembered, so signing in again does not quietly turn it back on (notifications/push.ts). When
 * the phone blocks us, the row says how to allow it and opens the system settings.
 */
function PushCard() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const [state, setState] = useState<PushState>('unsupported');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<'on' | 'off' | null>(null);

  useEffect(() => {
    let live = true;
    const read = () => void pushState().then((s) => { if (live) setState(s); }).catch(() => {});
    read();
    // Back from the system settings, the permission may have changed.
    const sub = AppState.addEventListener('change', (next) => { if (next === 'active') read(); });
    return () => { live = false; sub.remove(); };
  }, []);

  const run = async (which: 'on' | 'off') => {
    setBusy(true);
    setFailed(null);
    try {
      setState(await (which === 'on' ? turnOnPush() : turnOffPush()));
    } catch {
      setFailed(which);
    } finally {
      setBusy(false);
    }
  };

  const label = failed === 'on' ? t('axPushFailed')
    : failed === 'off' ? t('axPushOffFailed')
    : { unsupported: t('axPushUnsupportedH'), off: t('axPushOffH'), on: t('axPushOnH'), denied: t('axPushDeniedH') }[state];
  const canToggle = state === 'on' || state === 'off';

  return (
    <View style={[styles.push, { borderColor: c.warmline }]} testID="notes-push">
      <View style={styles.pushRow}>
        <MenuIcon icon="bell" />
        <AgText variant="lead" style={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 20 }} accessibilityLiveRegion="polite">{label}</AgText>
        <Switch value={state === 'on'} disabled={busy || !canToggle} onValueChange={(v) => void run(v ? 'on' : 'off')}
          accessibilityLabel={t('agNotifications')} testID="notes-push-toggle"
          trackColor={{ true: c.r, false: c.hairline }} thumbColor={c.onR} />
      </View>
      {state === 'denied' ? (
        <View style={styles.pushHelp}>
          <AgText variant="small">{t('axPushDeniedS')}</AgText>
          <View style={{ alignSelf: 'flex-start' }}>
            <Button size="sm" icon="arrowne" label={t('axPushOpenSettings')} onPress={() => void Linking.openSettings().catch(() => {})} testID="notes-push-settings" />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (_ag: Ag) => StyleSheet.create({
  center: { textAlign: 'center' },
  empty: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 12, gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  rowMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: 12, paddingRight: 4 },
  side: { width: 20, alignItems: 'center', gap: 8, paddingTop: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  push: { borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 8, gap: 8 },
  pushRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pushHelp: { gap: 8, paddingLeft: 52, paddingBottom: 4 },
});
