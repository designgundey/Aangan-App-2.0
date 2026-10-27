import { inServiceRegion } from './region';
import { normaliseVehicleNumber } from './vehicle';

/**
 * What the host setup screen still needs, as the string keys its toast and field borders use.
 *
 * Kept out of the screen so the rules can be tested without rendering it. They mirror what the
 * server will accept: a pin inside the service area, a description long enough to read, a price
 * above zero (a ₹0 listing could be booked) and a UPI id of the form name@bank.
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

export function setupMissing(input: SetupInput): SetupMissingKey[] {
  const missing: SetupMissingKey[] = [];
  if (input.name.trim().length <= 1) missing.push('setupMissingName');
  if (input.location.trim().length <= 1) missing.push('setupMissingLocation');
  if (!input.pin || !inServiceRegion(input.pin)) missing.push('setupMissingPin');
  if (input.description.trim().length <= 9) missing.push('setupMissingDescription');
  if (!(Number(input.price) > 0)) missing.push('setupMissingPrice');
  if (!/^[^\s@]+@[^\s@]+$/.test(input.upi.trim())) missing.push('setupMissingUpi');
  if (input.isDriver && !normaliseVehicleNumber(input.vehicleNumber)) missing.push('setupMissingVehicleNumber');
  return missing;
}
