import { uploadListingImage } from '@/api/endpoints';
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

/** A photo picked in the sign-up wizard before signing in: still on the phone, not uploaded. */
export const isLocalPhoto = (u?: string | null) => !!u && u.startsWith('data:');

/**
 * The URL a wizard photo is put up with: a hosted one as it is, a local one (picked while signed
 * out) uploaded now, as the website uploads its in-page photos at "Put my listing up".
 */
export async function hostedPhoto(u: string): Promise<string> {
  if (!isLocalPhoto(u)) return u;
  const ext = /^data:image\/(\w+)/.exec(u)?.[1] ?? 'jpg';
  return uploadListingImage(u, `photo.${ext === 'jpeg' ? 'jpg' : ext}`);
}
