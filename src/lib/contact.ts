import { Alert, Linking, Platform } from 'react-native';

/**
 * Reaching a provider.
 *
 * 1 Darjeeling introduces a traveller to a homestay, a driver, a café or a shop and charges a
 * convenience fee for the introduction. It is not a booking supplier and never holds the money
 * for a room or a ride. So these three actions — call, WhatsApp, directions — are not a
 * convenience bolted onto a booking funnel: they *are* the product, and they are what the
 * ₹1 fee and the ₹12 pass buy.
 *
 * The number always comes from `provider_phone` on GET /api/listings/:id. A listing whose
 * provider row has no contact line reports that plainly rather than offering a dead button.
 */

/** A number we can actually dial, or null. Anything shorter than a subscriber number is noise. */
export function normalisePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 10) return null;

  // A placeholder somebody typed to get past a required field. Production carries several
  // providers listed as 0000000000: ten digits, so a length check passes it, and the traveller
  // gets a Call button that dials nothing — worse than no button, because they blame the app or
  // the provider for a number that was never real.
  //
  // The check is on the last ten digits rather than the whole string, so a country code cannot
  // disguise one: +910000000000 is exactly as dead as 0000000000.
  const subscriber = digits.slice(-10);
  if (/^(\d)\1+$/.test(subscriber)) return null;

  return trimmed.startsWith('+') ? `+${digits}` : digits;
}

/**
 * wa.me wants digits with a country code and no punctuation. Our providers are stored E.164,
 * but a provider who typed a bare 10-digit number during onboarding would otherwise open a
 * chat with the wrong country — so an Indian subscriber number is given its 91 here rather
 * than being sent as-is.
 */
function whatsappDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
}

export function canContact(phone: string | null | undefined): boolean {
  return normalisePhone(phone) !== null;
}

/** Opens a URL, telling the user what failed rather than swallowing it. */
async function open(url: string, failure: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    Alert.alert(failure);
    return false;
  }
}

export async function callProvider(
  phone: string | null | undefined,
  labels: { unavailable: string; failed: string }
): Promise<boolean> {
  const number = normalisePhone(phone);
  if (!number) {
    Alert.alert(labels.unavailable);
    return false;
  }
  // `tel:` is a no-op on a tablet or a browser with no dialer, so the number is shown instead
  // of a button that appears to do nothing.
  if (Platform.OS === 'web') {
    Alert.alert(number);
    return false;
  }
  return open(`tel:${number}`, labels.failed);
}

export async function whatsappProvider(
  phone: string | null | undefined,
  message: string,
  labels: { unavailable: string; failed: string }
): Promise<boolean> {
  const number = normalisePhone(phone);
  if (!number) {
    Alert.alert(labels.unavailable);
    return false;
  }
  // wa.me resolves in the browser when WhatsApp is not installed, which is the behaviour we
  // want — the alternative, whatsapp://, dead-ends on a device without the app.
  const url = `https://wa.me/${whatsappDigits(number)}?text=${encodeURIComponent(message)}`;
  return open(url, labels.failed);
}

export type MapTarget = {
  latitude?: number | null;
  longitude?: number | null;
  /** Used only when there are no coordinates. */
  label?: string;
};

/**
 * Directions to a listing.
 *
 * Coordinates first, always: the listings table stores latitude and longitude, and searching
 * maps for "Norbu Homestay, Darjeeling" can land a traveller at a different property with a
 * similar name. The text query is the fallback for a listing that was published without a
 * pin, not the default.
 */
export async function openDirections(
  target: MapTarget,
  labels: { unavailable: string; failed: string }
): Promise<boolean> {
  const { latitude: lat, longitude: lng, label } = target;
  const hasPin = typeof lat === 'number' && typeof lng === 'number';

  if (hasPin) {
    const pin = `${lat},${lng}`;
    const name = encodeURIComponent(label ?? '');
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?ll=${pin}&q=${name || pin}`
        : Platform.OS === 'android'
          ? `geo:${pin}?q=${pin}(${name})`
          : `https://www.google.com/maps/search/?api=1&query=${pin}`;
    // A device with no maps app still has a browser.
    try {
      await Linking.openURL(url);
      return true;
    } catch {
      return open(
        `https://www.google.com/maps/search/?api=1&query=${pin}`,
        labels.failed
      );
    }
  }

  if (!label) {
    Alert.alert(labels.unavailable);
    return false;
  }
  const query = encodeURIComponent(label);
  return open(`https://www.google.com/maps/search/?api=1&query=${query}`, labels.failed);
}
