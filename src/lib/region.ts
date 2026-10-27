/**
 * The area aangan operates in, as a box. Mirrors the backend's SERVICE_REGION
 * (backend/src/lib/mapsLink.ts), which refuses a pin outside it; checking here first means a host
 * is told on the setup screen rather than after paying.
 */
export const SERVICE_REGION = { minLat: 26.35, maxLat: 27.4, minLng: 87.85, maxLng: 89.0 } as const;

export function inServiceRegion(pin: { latitude: number; longitude: number }): boolean {
  return (
    Number.isFinite(pin.latitude) &&
    Number.isFinite(pin.longitude) &&
    pin.latitude >= SERVICE_REGION.minLat &&
    pin.latitude <= SERVICE_REGION.maxLat &&
    pin.longitude >= SERVICE_REGION.minLng &&
    pin.longitude <= SERVICE_REGION.maxLng
  );
}
