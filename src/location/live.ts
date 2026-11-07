import { Platform } from 'react-native';

/**
 * Reading where the phone is right now, for the live location check on a café or shop.
 *
 * The point of capturing it live rather than pasting a Google Maps link is that the phone has to be
 * in the premises when the button is pressed, so this asks for one fresh, precise reading and says
 * plainly why when it cannot get one. `expo-location` is imported on demand: it is a native module,
 * and a screen that never captures a location should not load it (or fail on web, which has no use
 * for it).
 */

/** The person said no to the location permission. */
export class LocationDenied extends Error {
  constructor() {
    super('Location permission is off. Allow it in your phone settings and try again.');
    this.name = 'LocationDenied';
  }
}

/** The phone's location switch is off, or no reading arrived in time. */
export class LocationUnavailable extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LocationUnavailable';
  }
}

export type LivePosition = {
  latitude: number;
  longitude: number;
  /** Metres; the radius the phone is confident it is within. */
  accuracy: number;
  /** Android's flag for a reading from a mock-location app. */
  mocked: boolean;
};

/** A cold GPS fix indoors can take a while; past this it is better to say so than to spin. */
const FIX_TIMEOUT_MS = 25_000;

export async function captureLivePosition(): Promise<LivePosition> {
  if (Platform.OS === 'web') {
    throw new LocationUnavailable('Capture your location from the aangan app on your phone.');
  }
  const Location = await import('expo-location');

  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new LocationDenied();

  if (!(await Location.hasServicesEnabledAsync())) {
    throw new LocationUnavailable('Turn on your phone\'s location and try again.');
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () =>
        reject(
          new LocationUnavailable(
            'Your phone could not find your location in time. Go near a window or outside and try again.'
          )
        ),
      FIX_TIMEOUT_MS
    );
  });

  try {
    const fix = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      timeout,
    ]);
    const accuracy = fix.coords.accuracy;
    if (typeof accuracy !== 'number' || !Number.isFinite(accuracy) || accuracy <= 0) {
      throw new LocationUnavailable('Your phone did not say how accurate that reading was. Try again.');
    }
    return {
      latitude: fix.coords.latitude,
      longitude: fix.coords.longitude,
      accuracy,
      mocked: (fix as { mocked?: boolean }).mocked === true,
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Roughly where the traveller is, for "Near me" on a category. A coarse reading is enough and
 * comes faster; on the web the browser asks.
 */
export async function findMeRoughly(): Promise<{ lat: number; lng: number }> {
  if (Platform.OS === 'web') {
    const geo = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
    if (!geo) throw new LocationUnavailable('This browser cannot share your location.');
    return new Promise((resolve, reject) =>
      geo.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => reject(new LocationDenied()),
        { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
      ),
    );
  }
  const Location = await import('expo-location');
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new LocationDenied();
  const fix = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { lat: fix.coords.latitude, lng: fix.coords.longitude };
}

/** Straight-line km between the traveller and a listing's pin, or null without a pin. */
export function kmBetween(a: { lat: number; lng: number }, it: { latitude?: number | null; longitude?: number | null }): number | null {
  const lat = Number(it?.latitude);
  const lng = Number(it?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (!lat && !lng)) return null;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(lat - a.lat);
  const dLng = rad(lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
