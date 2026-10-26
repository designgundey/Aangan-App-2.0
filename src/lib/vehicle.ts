/**
 * Indian vehicle registration numbers, as read off the front number plate.
 *
 * Mirrors `backend/src/lib/vehicleNumber.ts`, so a typo is caught on the phone before the host
 * reaches the payment step rather than bounced by the server after it. Only the shape is checked
 * (state, district, optional series, running number — or the Bharat series); the plate photo in
 * the driver's verification is what proves the number is real.
 */

const STANDARD = /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/;
const BHARAT_SERIES = /^\d{2}BH\d{4}[A-Z]{1,2}$/;

export const VEHICLE_TYPE_MAX_LENGTH = 60;

/** The number upper-cased with no spaces or hyphens, or null if it is not a plate. */
export function normaliseVehicleNumber(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const compact = raw.toUpperCase().replace(/[\s-]+/g, '');
  if (compact.length < 8 || compact.length > 11) return null;
  return STANDARD.test(compact) || BHARAT_SERIES.test(compact) ? compact : null;
}

/** `WB74A1234` → `WB 74 A 1234`, for showing a plate the way it is written on the vehicle. */
export function formatVehicleNumber(normalised: string): string {
  const bharat = /^(\d{2})(BH)(\d{4})([A-Z]{1,2})$/.exec(normalised);
  if (bharat) return bharat.slice(1).join(' ');
  const m = /^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/.exec(normalised);
  return m ? m.slice(1).filter(Boolean).join(' ') : normalised;
}
