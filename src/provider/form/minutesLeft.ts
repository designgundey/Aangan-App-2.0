/**
 * How long the rest of the host sign-up takes, from the steps still to come: about 2.5 short steps
 * a minute, so six steps read 2, 2, 2, 1, 1 minutes, then 0 (the last step).
 */
export function minutesLeft(stepsLeft: number): number {
  return stepsLeft <= 0 ? 0 : Math.max(1, Math.ceil(stepsLeft / 2.5));
}
