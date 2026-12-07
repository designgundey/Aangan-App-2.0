/**
 * What the host sign-up hands the sign-in screen, as the website's ConsentCheck.tsx
 * setLoginPrefill / readLoginPrefill: the WhatsApp number to fill in (still editable there) and
 * whether I Agree was already ticked. Kept in memory for this run of the app (the website keeps it
 * in sessionStorage), never in the route, so the number stays out of links.
 */
export type LoginPrefill = { phone?: string; agreed?: boolean };

let held: LoginPrefill = {};

export function setLoginPrefill(p: LoginPrefill): void {
  held = { ...p };
}

/** The last ten digits of the number, and the tick; empty when the sign-up left nothing. */
export function readLoginPrefill(): LoginPrefill {
  const phone = typeof held.phone === 'string' ? held.phone.replace(/\D/g, '').slice(-10) : '';
  return { phone: phone || undefined, agreed: held.agreed === true };
}

export function clearLoginPrefill(): void {
  held = {};
}
