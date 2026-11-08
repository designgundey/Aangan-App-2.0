/**
 * The invite code from a host shortcut link (/provider/join?type=homestay&ref=CODE), kept in memory
 * until the sign-in form asks for it. The website does the same with /login?ref=CODE.
 */
let pending = '';

export function setPendingInvite(code: string): void {
  pending = code;
}

export function getPendingInvite(): string {
  return pending;
}
