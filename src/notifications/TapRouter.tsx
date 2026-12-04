import { usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';

import { useAudience } from '@/lib/audience';
import { notificationTarget } from '@/lib/notificationLink';
import { useStore } from '@/state/store';
import { listenForArrivals, listenForTaps, type PushTapData } from './local';

/**
 * Opens the right screen when a phone notification is tapped: the booking it is about, or the
 * screen a message from the team was sent with (lib/notificationLink.ts). It used to just open the
 * app wherever it was.
 *
 * A tap that launches the app waits until the splash has routed on (pathname leaves '/') and
 * the stored state has loaded, so the splash's own redirect does not replace it.
 */
export function NotificationTapRouter() {
  const router = useRouter();
  const pathname = usePathname();
  const { state, markRead, syncNotifications } = useStore();
  const { side } = useAudience();
  const [pending, setPending] = useState<PushTapData | null>(null);

  useEffect(() => listenForTaps((data) => setPending(data)), []);

  // A notification arriving while the app is open refreshes the list and the bell's count, as the
  // website's PushBridge does. Only for a signed-in person: the list is theirs.
  const signedIn = state.signedIn;
  useEffect(() => {
    if (!signedIn) return undefined;
    return listenForArrivals(() => void syncNotifications().catch(() => {}));
  }, [signedIn, syncNotifications]);

  useEffect(() => {
    if (!pending || !state.hydrated || pathname === '/') return;
    const data = pending;
    setPending(null);

    if (data.notificationId) markRead(data.notificationId);
    void syncNotifications().catch(() => {});
    const target = notificationTarget(data, {
      bookings: state.bookings,
      isHost: !!state.provider,
      businessSide: side === 'business',
    });
    if (target?.type === 'url') void Linking.openURL(target.url).catch(() => {});
    else router.push((target?.path ?? '/notifications') as never);
  }, [pending, state.hydrated, state.bookings, state.provider, pathname, side, router, markRead, syncNotifications]);

  return null;
}
