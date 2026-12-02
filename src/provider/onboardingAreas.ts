import type { Area } from './AreasPicker';

// A driver's pickup areas, picked on host setup and sent at sign-up in the onboarding body's
// `extras.areas` (POST /api/providers/onboard). Held here, like the setup photo
// (onboardingPhoto.ts), while the host moves from setup to the plan screen.
let pending: Area[] = [];

export function setOnboardingAreas(areas: Area[]) {
  pending = areas.slice();
}

export function getOnboardingAreas(): Area[] {
  return pending;
}

export function clearOnboardingAreas() {
  pending = [];
}
