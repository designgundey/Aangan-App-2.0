/**
 * Version checks against the server's policy (GET /api/app/version).
 *
 * A release that changes a price or an API can leave older builds charging or showing the wrong
 * thing. The server names the oldest version it still supports, and a build below it is asked to
 * update before it does anything else.
 */

/** Compares dotted versions numerically: -1, 0 or 1. Missing or non-numeric parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

export type VersionPolicy = { min_version?: string; latest_version?: string };

/**
 * 'required' blocks the app, 'available' may suggest an update, 'ok' does nothing. Anything the
 * policy does not say, or a version this build cannot read, is 'ok': failing open is right for a
 * check that must never lock out a working app because of a bad server answer.
 */
export function updateStatus(current: string | null | undefined, policy: VersionPolicy | null): 'required' | 'available' | 'ok' {
  if (!current || !policy) return 'ok';
  if (policy.min_version && compareVersions(current, policy.min_version) < 0) return 'required';
  if (policy.latest_version && compareVersions(current, policy.latest_version) < 0) return 'available';
  return 'ok';
}
