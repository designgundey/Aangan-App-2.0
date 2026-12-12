import type { ProviderRoleId } from '@/data/content';
import type { SetupStep, WizDish, WizRoom } from '@/lib/setupForm';
import type { PhoneFix } from '@/provider/listingLocation';

import type { Area } from '../AreasPicker';
import type { Pin } from './PlaceField';

/**
 * The host sign-up's answers while they are being given, kept for this app run (as the website
 * keeps its wizard draft in sessionStorage). Going back to the type screen, or out to sign in at
 * "Put my listing up", remounts the questions screen; this brings the answers and the step back.
 * Photos picked before signing in are kept as data: URIs and uploaded at "Put my listing up"
 * (onboardingPhoto.ts hostedPhoto).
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
  /** The link only placed the pin near the place: it is not sent to confirm the place. */
  mapsApprox?: boolean;
  gps: PhoneFix | null;
  /** A driver's or guide's day price. */
  price: string;
  /** A homestay's rooms. */
  rooms: WizRoom[];
  /** A cafe's dishes or a shop's goods. */
  menu: WizDish[];
  /** Ticked ready-made offer keys and the host's own words. */
  offers: string[];
  /** Up to 8, the first is the cover: hosted URLs or data: URIs not yet uploaded. */
  photos: string[];
  /** A driver's pickup areas. */
  areas: Area[];
  /** A cafe's delivery: how far it delivers, in metres (0 or missing: no delivery). */
  deliveryM?: number;
};

let draft: SetupDraft | null = null;
/**
 * Adding another listing to a business that is already live (/provider/setup?add=1) keeps its own
 * draft, as the website keeps its add-mode draft under its own key: the first business's sign-up
 * answers are never mixed into it.
 */
let addDraft: SetupDraft | null = null;
/** I Agree, ticked on the type step (any business type). */
let agreed = false;

export function getSetupDraft(role: string, add = false): SetupDraft | null {
  const d = add ? addDraft : draft;
  return d && d.role === role ? d : null;
}

/** The draft whatever its type: signing in can clear the local provider (no server row yet). */
export function getAnySetupDraft(add = false): SetupDraft | null {
  return add ? addDraft : draft;
}

export function saveSetupDraft(next: SetupDraft, add = false) {
  if (add) addDraft = next;
  else draft = next;
}

export function clearSetupDraft(add = false) {
  if (add) {
    addDraft = null;
    return;
  }
  draft = null;
  agreed = false;
}

export function getSetupAgreed(): boolean {
  return agreed;
}

export function setSetupAgreed(on: boolean) {
  agreed = on;
}
