import { straightKm } from '@/lib/nearPlaces';

import type { Area } from './AreasPicker';

/**
 * The places a hill driver most often covers, as pills on the place step: Darjeeling's towns, the
 * Kalimpong side, Sikkim, and the plains' station and airport. Each carries its own position (the
 * saved area does), so this list need not match lib/nearPlaces.
 */
export const COVER_PLACES: Area[] = [
  { name: 'Darjeeling', lat: 27.041, lng: 88.2663 },
  { name: 'Kurseong', lat: 26.88, lng: 88.279 },
  { name: 'Mirik', lat: 26.887, lng: 88.187 },
  { name: 'Kalimpong', lat: 27.0594, lng: 88.4695 },
  { name: 'Tinchuley', lat: 27.047, lng: 88.345 },
  { name: 'Takdah', lat: 27.033, lng: 88.36 },
  { name: 'Lamahatta', lat: 27.078, lng: 88.365 },
  { name: 'Pedong', lat: 27.157, lng: 88.613 },
  { name: 'Lava', lat: 27.087, lng: 88.661 },
  { name: 'Sittong', lat: 26.88, lng: 88.36 },
  { name: 'Gangtok (Sikkim)', lat: 27.3389, lng: 88.6065 },
  { name: 'Pelling (Sikkim)', lat: 27.3, lng: 88.235 },
  { name: 'Namchi (Sikkim)', lat: 27.165, lng: 88.364 },
  { name: 'Siliguri', lat: 26.7271, lng: 88.3953 },
  { name: 'NJP Station', lat: 26.6833, lng: 88.4429 },
  { name: 'Bagdogra Airport', lat: 26.6812, lng: 88.3286 },
  { name: 'Ghum', lat: 27.0087, lng: 88.253 },
  { name: 'Tiger Hill', lat: 27.0028, lng: 88.267 },
  { name: 'Sonada', lat: 26.98, lng: 88.229 },
  { name: 'Sukhia Pokhri', lat: 26.994, lng: 88.17 },
  { name: 'Lepchajagat', lat: 27.029, lng: 88.201 },
  { name: 'Maneybhanjang', lat: 27.008, lng: 88.112 },
  { name: 'Sandakphu', lat: 27.106, lng: 88.001 },
  { name: 'Rimbik', lat: 27.12, lng: 88.1 },
  { name: 'Bijanbari', lat: 27.15, lng: 88.21 },
  { name: 'Rangli Rangliot', lat: 26.98, lng: 88.33 },
  { name: 'Chatakpur', lat: 26.97, lng: 88.3 },
  { name: 'Algarah', lat: 27.08, lng: 88.56 },
  { name: 'Lolegaon', lat: 27.01, lng: 88.57 },
  { name: 'Rishop', lat: 27.103, lng: 88.637 },
  { name: 'Kolakham', lat: 27.11, lng: 88.66 },
  { name: 'Gorubathan', lat: 26.97, lng: 88.7 },
  { name: 'Jhalong', lat: 27.03, lng: 88.85 },
  { name: 'Melli', lat: 27.08, lng: 88.44 },
  { name: 'Rangpo (Sikkim)', lat: 27.18, lng: 88.53 },
  { name: 'Jorethang (Sikkim)', lat: 27.11, lng: 88.32 },
  { name: 'Ravangla (Sikkim)', lat: 27.306, lng: 88.364 },
  { name: 'Rinchenpong (Sikkim)', lat: 27.24, lng: 88.27 },
  { name: 'Yuksom (Sikkim)', lat: 27.37, lng: 88.22 },
  { name: 'Tsomgo Lake (Sikkim)', lat: 27.375, lng: 88.764 },
  { name: 'Zuluk (Sikkim)', lat: 27.25, lng: 88.78 },
  { name: 'Lachung (Sikkim)', lat: 27.689, lng: 88.743 },
  { name: 'Lachen (Sikkim)', lat: 27.72, lng: 88.56 },
  { name: 'Lataguri (Dooars)', lat: 26.71, lng: 88.77 },
  { name: 'Chalsa (Dooars)', lat: 26.89, lng: 88.81 },
  { name: 'Kakarbhitta (Nepal border)', lat: 26.63, lng: 88.16 },
];

/** How many cover places show before "Show more places". */
export const COVER_SHOWN = 12;

/** The cover places nearest the starting point first (as listed when there is no point yet). */
export function coverPlacesNear(base: { lat: number; lng: number } | null): Area[] {
  if (!base) return COVER_PLACES;
  return [...COVER_PLACES].sort((a, b) => straightKm(base, a) - straightKm(base, b));
}
