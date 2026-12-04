import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { isApiEnabled } from '@/api/client';
import { registerPushToken, unregisterPushToken } from '@/api/endpoints';

import { easProjectId, getPushToken, lastPushToken, load } from './local';

/**
 * The phone's push on/off, as the website's PushCard (pages/Notifications.tsx, lib/webPush.ts):
 * - unsupported: no push here (web, Expo Go, a build without an EAS project);
 * - denied: the phone blocks our notifications and will not ask again (system settings only);
 * - off: allowed or not asked yet, but this phone is not registered (or the person turned it off);
 * - on: registered with the server.
 */
export type PushState = 'unsupported' | 'off' | 'on' | 'denied';

/**
 * Set when the person turns notifications off here, so signing in (or coming back to the app)
 * does not quietly register the phone again. Cleared when they turn them back on.
 */
const OFF_KEY = 'aangan.push.off';

export async function pushTurnedOff(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(OFF_KEY)) === '1';
  } catch {
    return false;
  }
}

async function setTurnedOff(off: boolean): Promise<void> {
  try {
    if (off) await AsyncStorage.setItem(OFF_KEY, '1');
    else await AsyncStorage.removeItem(OFF_KEY);
  } catch {
    // Storage refused: the choice lasts this session only.
  }
}

const platformName = (): 'ios' | 'android' => (Platform.OS === 'ios' ? 'ios' : 'android');

/** Where push stands on this phone right now. Never asks for permission. */
export async function pushState(): Promise<PushState> {
  if (Platform.OS === 'web' || !easProjectId()) return 'unsupported';
  const Notifications = await load();
  if (!Notifications) return 'unsupported';
  try {
    const perms = await Notifications.getPermissionsAsync();
    if (!perms.granted) return perms.canAskAgain === false ? 'denied' : 'off';
    return (await pushTurnedOff()) ? 'off' : 'on';
  } catch {
    return 'unsupported';
  }
}

/**
 * Turns push on: asks for permission if it can, then registers this phone's token with the server.
 * Resolves to the new state ('denied' when the phone refused); throws when the server call fails.
 */
export async function turnOnPush(): Promise<PushState> {
  const token = await getPushToken({ requestPermission: true });
  if (!token) {
    const now = await pushState();
    return now === 'on' ? 'off' : now;
  }
  if (isApiEnabled()) await registerPushToken(token, platformName());
  await setTurnedOff(false);
  return 'on';
}

/** Turns push off: remembers the choice and removes this phone's token from the server. */
export async function turnOffPush(): Promise<PushState> {
  await setTurnedOff(true);
  try {
    const token = lastPushToken() ?? (await getPushToken());
    if (token && isApiEnabled()) await unregisterPushToken(token);
  } catch (err) {
    await setTurnedOff(false);
    throw err;
  }
  return 'off';
}

/**
 * The sign-in and back-to-the-app registration (state/store.tsx), unless the person turned push
 * off here. With `requestPermission` it may ask once (the first sign-in).
 */
export async function registerPushIfWanted({ requestPermission = false }: { requestPermission?: boolean } = {}): Promise<void> {
  if (Platform.OS === 'web' || !isApiEnabled()) return;
  if (await pushTurnedOff()) return;
  const token = await getPushToken({ requestPermission });
  if (token) await registerPushToken(token, platformName());
}
