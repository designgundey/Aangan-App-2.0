/**
 * The one step a host has to take before they can add a listing, or null when they can.
 *
 * In order: become a host at all, finish the setup (which creates the host and its first listing
 * on the server), pay the ₹499 registration, renew a lapsed plan, then get the documents verified.
 * The listing editor shows this step instead of a form the server would refuse.
 */
export type HostGate = 'join' | 'setup' | 'pay' | 'renew' | 'verify';

export function hostGate(
  provider:
    | {
        id?: string;
        planActive: boolean;
        planLive?: boolean;
        kycStatus?: string;
      }
    | null
    | undefined,
  options: { apiEnabled: boolean } = { apiEnabled: true }
): HostGate | null {
  if (!provider) return 'join';
  // Without a server id the host exists only on this phone: nothing to pay for or list under.
  if (options.apiEnabled && !provider.id) return 'setup';
  if (!provider.planActive) return 'pay';
  if (provider.planLive === false) return 'renew';
  if (options.apiEnabled && provider.kycStatus !== 'verified') return 'verify';
  return null;
}
