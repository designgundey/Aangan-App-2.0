import { api } from '@/api/client';
import type { ProviderDTO } from '@/api/types';

import { locationCheckBody, type PhoneFix } from './listingLocation';

// The place's confirmation picked on host setup (a Google Maps link and/or the phone's reading),
// sent at sign-up as the onboarding body's `location_check` (POST /api/providers/onboard). Held
// here, like the pickup areas (onboardingAreas.ts), while the host moves from setup to the plan
// screen. A failed check does not block sign-up: the server's `location_check_error` is kept for
// the plan screen to show once.
type Check = { mapsUrl?: string; fix?: PhoneFix | null };

let pending: Check | null = null;
let lastError: string | null = null;

export function setOnboardingLocationCheck(check: Check | null) {
  const link = (check?.mapsUrl ?? '').trim();
  pending = check && (link || check.fix) ? { mapsUrl: link, fix: check.fix ?? null } : null;
}

/** The `location_check` body, or null when the host gave neither. */
export function getOnboardingLocationCheck(): ReturnType<typeof locationCheckBody> | null {
  return pending ? locationCheckBody(pending) : null;
}

export function clearOnboardingLocationCheck() {
  pending = null;
}

/** The server's sentence for a check that failed at sign-up, read once. */
export function takeOnboardingLocationError(): string | null {
  const e = lastError;
  lastError = null;
  return e;
}

/**
 * POST /api/providers/onboard with `location_check`. Kept here rather than in
 * src/api/endpoints.ts, whose onboardProvider returns only the provider and drops
 * `location_check_error`.
 */
export async function onboardWithLocationCheck(
  input: Record<string, unknown>,
  check: ReturnType<typeof locationCheckBody>
): Promise<ProviderDTO> {
  const res = await api.post<{ provider: ProviderDTO; location_check_error?: string }>(
    '/api/providers/onboard',
    { ...input, location_check: check },
    { auth: true }
  );
  lastError = res.location_check_error ? String(res.location_check_error) : null;
  return res.provider;
}
