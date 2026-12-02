import type { ProviderRoleId } from '@/data/content';
import type { SetupStep } from '@/lib/setupForm';
import type { PhoneFix } from '@/provider/listingLocation';

import type { Pin } from './PlaceField';

/**
 * The host sign-up's answers while they are being given, kept for this app run (as the website
 * keeps its wizard draft in sessionStorage). Going back to the type screen, or out to sign in at
 * "Put my listing up", remounts the questions screen; this brings the answers and the step back.
 * The picked photo and a driver's areas have their own holders (onboardingPhoto, onboardingAreas).
 */
export type SetupDraft = {
  /** The business type these answers were given for; another type starts afresh. */
  role: ProviderRoleId;
  step: SetupStep;
  name: string;
  phone: string;
  location: string;
  pin: Pin | null;
  mapsUrl: string;
  gps: PhoneFix | null;
  description: string;
  price: string;
  upi: string;
  vehicle: string;
  vehicleNumber: string;
  photo: string;
};

let draft: SetupDraft | null = null;

export function getSetupDraft(role: string): SetupDraft | null {
  return draft && draft.role === role ? draft : null;
}

/** The draft whatever its type: signing in can clear the local provider (no server row yet). */
export function getAnySetupDraft(): SetupDraft | null {
  return draft;
}

export function saveSetupDraft(next: SetupDraft) {
  draft = next;
}

export function clearSetupDraft() {
  draft = null;
}
