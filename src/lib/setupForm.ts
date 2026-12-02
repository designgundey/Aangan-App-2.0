import { inServiceRegion } from './region';
import { normaliseVehicleNumber } from './vehicle';

/**
 * What the host setup screen still needs, as the string keys its toast and field borders use.
 *
 * Kept out of the screen so the rules can be tested without rendering it. They mirror what the
 * server will accept: a pin inside the service area, a description long enough to read, a price
 * above zero (a ₹0 listing could be booked) and, when given, a UPI id of the form name@bank.
 */
export type SetupMissingKey =
  | 'setupMissingName'
  | 'setupMissingLocation'
  | 'setupMissingPin'
  | 'setupMissingDescription'
  | 'setupMissingPrice'
  | 'setupMissingUpi'
  | 'setupMissingVehicleNumber';

export type SetupInput = {
  name: string;
  location: string;
  pin: { latitude: number; longitude: number } | null;
  description: string;
  price: string;
  upi: string;
  isDriver: boolean;
  vehicleNumber: string;
};

export type ListingMissingKey = Extract<
  SetupMissingKey,
  'setupMissingName' | 'setupMissingLocation' | 'setupMissingPin' | 'setupMissingDescription' | 'setupMissingPrice'
>;

/**
 * What any listing needs before it can be saved: the same rules for a host's first listing (in
 * setup) and every one after it (in the listing editor).
 */
export function listingMissing(input: Pick<SetupInput, 'name' | 'location' | 'pin' | 'description' | 'price'>): ListingMissingKey[] {
  const missing: ListingMissingKey[] = [];
  if (input.name.trim().length <= 1) missing.push('setupMissingName');
  if (input.location.trim().length <= 1) missing.push('setupMissingLocation');
  if (!input.pin || !inServiceRegion(input.pin)) missing.push('setupMissingPin');
  if (input.description.trim().length <= 9) missing.push('setupMissingDescription');
  // Whole rupees between ₹100 and ₹1,00,000, the same rule as the website's setup form.
  const price = input.price.trim();
  if (!/^\d+$/.test(price) || Number(price) < 100 || Number(price) > 100000) missing.push('setupMissingPrice');
  return missing;
}

/**
 * Host setup: a listing, plus, for a driver, the vehicle. The UPI id is optional (quick sign-up:
 * a host can add it later, the server takes an empty one) but checked when it is filled in.
 */
export function setupMissing(input: SetupInput): SetupMissingKey[] {
  const missing: SetupMissingKey[] = listingMissing(input);
  const upi = input.upi.trim();
  if (upi && !/^[^\s@]+@[^\s@]+$/.test(upi)) missing.push('setupMissingUpi');
  if (input.isDriver && !normaliseVehicleNumber(input.vehicleNumber)) missing.push('setupMissingVehicleNumber');
  return missing;
}


/**
 * The host sign-up's questions, one per screen, in the website's order (frontend useHostWizard
 * stepsFor): the business type, where it is, the name and number, what it offers (the description
 * and photo here), the price, a driver's pickup areas, then the review.
 */
export type SetupStep = 'type' | 'place' | 'name' | 'extras' | 'price' | 'areas' | 'review';

export function setupStepsFor(role: string | null | undefined): SetupStep[] {
  return ['type', 'place', 'name', 'extras', 'price', ...(role === 'driver' ? (['areas'] as const) : []), 'review'];
}

/** The question each missing answer belongs to, so a step reports only its own and the review can send a host back to it. */
export const SETUP_KEY_STEP: Record<SetupMissingKey, SetupStep> = {
  setupMissingLocation: 'place',
  setupMissingPin: 'place',
  setupMissingName: 'name',
  setupMissingDescription: 'extras',
  setupMissingVehicleNumber: 'extras',
  setupMissingPrice: 'price',
  setupMissingUpi: 'price',
};

/** An Indian mobile number (the website's lib/hostFormChecks isValidPhone): 10 digits from 6 to 9, a +91 or 0 in front dropped. */
export function isValidPhone(raw: string): boolean {
  let d = (raw || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d);
}

/** The last 10 digits of a stored number (+91 98765 43210 → 9876543210), to prefill the WhatsApp field. */
export const last10 = (p?: string | null) => (p || '').replace(/\D/g, '').slice(-10);
