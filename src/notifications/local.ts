import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * On-device booking alerts. These are deliberately local notifications: no
 * phone number, Expo push token, or booking data is sent to a third party.
 * Server-originated push can be added later once the backend has a protected
 * token-registration endpoint and an Expo push delivery worker.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function canNotify(): Promise<boolean> {
  // Browser notifications have their own permission model; keep the app's
  // in-app activity feed as the reliable web experience.
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('bookings', {
      name: 'Booking updates',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted || requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

/** Show a privacy-preserving confirmation alert on the device. */
export async function notifyBookingConfirmed(bookingId: string): Promise<void> {
  try {
    if (!(await canNotify())) return;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Booking confirmed',
        body: 'Your 1 Darjeeling booking is confirmed. Open the app to view it.',
        data: { bookingId },
        sound: 'default',
      },
      trigger: Platform.OS === 'android' ? { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 1, channelId: 'bookings' } : null,
    });
  } catch {
    // The activity feed remains the in-app source of truth if permission is
    // denied or a platform notification API is unavailable.
  }
}
