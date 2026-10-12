import type { PickedFile } from '@/media/pick';

// Base64 camera data can be several megabytes. Keep it out of persisted app state and Android
// AsyncStorage while the provider moves from setup to checkout.
let selectedPhoto: PickedFile | null = null;

export function setOnboardingPhoto(photo: PickedFile | null) {
  selectedPhoto = photo;
}

export function getOnboardingPhoto(): PickedFile | null {
  return selectedPhoto;
}

export function clearOnboardingPhoto() {
  selectedPhoto = null;
}
