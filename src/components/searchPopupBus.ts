/** Opens the header's search popup from anywhere (SearchPopupHost listens). No imports, so the header can use it. */
const listeners = new Set<(open: boolean) => void>();

export function openSearchPopup() {
  listeners.forEach((l) => l(true));
}

export function onSearchPopup(l: (open: boolean) => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
