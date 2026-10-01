/**
 * Lets a screen ask for the Categories sheet to be open again once it has navigated back.
 *
 * The sheet's open state lives with the bottom bar in app/_layout.tsx, and that closes the sheet
 * whenever the route changes. A category opened from the sheet should go back to the sheet, not to
 * whatever screen happened to be underneath it, so the category screen raises this just before it
 * goes back, and the layout opens the sheet on the route change that follows instead of closing it.
 */
type Listener = () => void;

const listeners = new Set<Listener>();

export function reopenCategorySheetAfterBack(): void {
  listeners.forEach((listener) => listener());
}

export function onReopenCategorySheet(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Appended to every route the Categories sheet opens, so the screen knows where it came from. */
export const FROM_CATEGORIES = 'from=categories';
