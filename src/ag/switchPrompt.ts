/**
 * The "Switch to Traveller?" signal, on its own so the store can raise it without importing the
 * chrome (which imports the store). SwitchPromptHost (chrome.tsx) listens and shows the sheet.
 */
export type SwitchWhat = 'book' | 'save';

const listeners = new Set<(what: SwitchWhat) => void>();

/**
 * On the business side, booking or saving asks to switch to Traveller first (the server refuses both
 * from Business mode). Returns true when it asked, so the caller stops there.
 */
export function askToSwitch(what: SwitchWhat): boolean {
  if (!listeners.size) return false;
  listeners.forEach((fn) => fn(what));
  return true;
}

/** Listen for the ask; returns the way to stop. */
export function onSwitchAsked(fn: (what: SwitchWhat) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
