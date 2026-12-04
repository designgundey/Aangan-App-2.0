import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

/**
 * On-device booking alerts.
 *
 * The booking confirmation below is a local notification. The server also pushes through Expo
 * (backend lib/push.ts) to the token `getPushToken` registers; `listenForTaps` opens the right
 * screen when one of those is tapped.
 *
 * Everything here loads `expo-notifications` lazily, and nothing runs at import time. That
 * matters more than it looks: the module used to be imported at file scope and to call
 * `setNotificationHandler` as a side effect, so simply importing it was enough to throw — which
 * is exactly what happened in Expo Go, where push support was removed in SDK 53. Because
 * `state/store.tsx` imports this module, that single throw took the entire app down at startup
 * rather than disabling one optional feature.
 *
 * A notification is a nice-to-have on top of the in-app activity feed. It should never be able
 * to prevent the app from starting.
 *
 * Expo Go is checked for explicitly rather than caught. `expo-notifications` pulls in a
 * side-effect module (TokenAutoRegistration.fx) that registers a push-token listener as the
 * module evaluates, and on Android in Expo Go that throws outright — it escapes the dynamic
 * import's own rejection handler and surfaces as an uncaught error. There is no catching it
 * after the fact, so the module is simply never loaded there. A development or production
 * build is unaffected and behaves exactly as before.
 */

/** Expo Go — the store client — cannot do notifications since SDK 53. */
const IS_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

type NotificationsModule = typeof import('expo-notifications');

let modulePromise: Promise<NotificationsModule | null> | null = null;
let handlerSet = false;

/** The module, or null wherever it cannot run. Resolved once and cached either way. */
export async function load(): Promise<NotificationsModule | null> {
  if (IS_EXPO_GO) return null;
  if (!modulePromise) {
    modulePromise = import('expo-notifications')
      .then((mod) => mod)
      .catch(() => null);
  }
  return modulePromise;
}

async function prepare(): Promise<NotificationsModule | null> {
  const Notifications = await load();
  if (!Notifications) return null;

  if (!handlerSet) {
    try {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      handlerSet = true;
    } catch {
      // A runtime without a notifications implementation (Expo Go since SDK 53) throws here.
      // The in-app feed remains the source of truth.
      return null;
    }
  }
  return Notifications;
}

async function canNotify(Notifications: NotificationsModule): Promise<boolean> {
  // Browser notifications have their own permission model; keep the app's in-app activity feed
  // as the reliable web experience.
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('bookings', {
      name: 'Booking updates',
      importance: Notifications.AndroidImportance.DEFAULT,
      // No `sound` key: the channel then plays the system default. Passing 'default' here is read
      // as the name of a bundled custom sound and logs an error on every confirmation.
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }
  const requested = await Notifications.requestPermissionsAsync();
  return (
    requested.granted ||
    requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  );
}

let cachedPushToken: string | null = null;

/** The EAS project id push tokens are issued for; none in a build made without EAS. */
export function easProjectId(): string | undefined {
  return (
    (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ??
    Constants.easConfig?.projectId
  );
}

/**
 * This device's Expo push token, or null wherever one can't or shouldn't be had.
 *
 * With `requestPermission`, it asks once in the sign-in flow; otherwise it only returns an
 * already-authorised token. Also null in Expo Go, on web, and in a build with no EAS project id.
 */
export async function getPushToken({ requestPermission = false }: { requestPermission?: boolean } = {}): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return null;
    const Notifications = await load();
    if (!Notifications) return null;
    const projectId = easProjectId();
    if (!projectId) return null;
    let perms = await Notifications.getPermissionsAsync();
    if (!perms.granted && requestPermission) {
      perms = await Notifications.requestPermissionsAsync();
    }
    if (!perms.granted) return null;
    await ensureServerChannel(Notifications);
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    cachedPushToken = data;
    return data;
  } catch {
    return null;
  }
}

/**
 * The Android channel the server's pushes use (backend lib/push.ts sends `channelId: 'default'`).
 * Without it Android files them under a generic "Miscellaneous" channel at low importance, so
 * a booking request or a message from the team would arrive silently.
 */
async function ensureServerChannel(Notifications: NotificationsModule): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Bookings and updates',
      importance: Notifications.AndroidImportance.HIGH,
    });
  } catch {
    // The push still arrives on the fallback channel.
  }
}

/** What the server puts in a push's data (backend lib/inApp.ts and lib/broadcast.ts). */
export type PushTapData = {
  kind?: string;
  refId?: string | null;
  link?: string | null;
  notificationId?: string;
};

const asTapData = (raw: unknown): PushTapData => {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
  return { kind: str(d.kind), refId: str(d.refId) ?? null, link: str(d.link) ?? null, notificationId: str(d.notificationId) };
};

/**
 * Calls `onTap` when the person taps one of our notifications on the phone, including the one
 * that launched the app from closed. Returns a function that stops listening. Does nothing on
 * web and in Expo Go.
 */
export function listenForTaps(onTap: (data: PushTapData) => void): () => void {
  let stopped = false;
  let sub: { remove: () => void } | null = null;
  const seen = new Set<string>();
  const handle = (response: { notification: { request: { identifier: string; content: { data?: unknown } } } } | null) => {
    if (!response || stopped) return;
    const id = response.notification.request.identifier;
    // The launch tap is reported by both calls below; act on it once.
    if (seen.has(id)) return;
    seen.add(id);
    onTap(asTapData(response.notification.request.content.data));
  };
  if (Platform.OS !== 'web') {
    void load().then((Notifications) => {
      if (!Notifications || stopped) return;
      try {
        sub = Notifications.addNotificationResponseReceivedListener(handle);
        void Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
      } catch {
        // No notifications in this runtime; the Activity list still works.
      }
    });
  }
  return () => {
    stopped = true;
    sub?.remove();
  };
}

/**
 * Calls `onArrive` when one of our notifications arrives while the app is open (the website's
 * PushBridge 'aangan:push'), so the list and the bell's count catch up at once. Returns a
 * function that stops listening. Does nothing on web and in Expo Go.
 */
export function listenForArrivals(onArrive: () => void): () => void {
  let stopped = false;
  let sub: { remove: () => void } | null = null;
  if (Platform.OS !== 'web') {
    void load().then((Notifications) => {
      if (!Notifications || stopped) return;
      try {
        sub = Notifications.addNotificationReceivedListener(() => {
          if (!stopped) onArrive();
        });
      } catch {
        // No notifications in this runtime; the list refreshes when opened.
      }
    });
  }
  return () => {
    stopped = true;
    sub?.remove();
  };
}

/** The token handed out by `getPushToken` this session, so sign-out can remove it. */
export function lastPushToken(): string | null {
  return cachedPushToken;
}

/** Show a privacy-preserving confirmation alert on the device. */
export async function notifyBookingConfirmed(bookingId: string): Promise<void> {
  try {
    const Notifications = await prepare();
    if (!Notifications) return;
    if (!(await canNotify(Notifications))) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Booking confirmed',
        body: 'Your aangan booking is confirmed. Open the app to view it.',
        data: { bookingId },
        sound: true,
      },
      trigger:
        Platform.OS === 'android'
          ? {
              type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
              seconds: 1,
              channelId: 'bookings',
            }
          : null,
    });
  } catch {
    // The activity feed remains the in-app source of truth if permission is denied or a
    // platform notification API is unavailable.
  }
}
