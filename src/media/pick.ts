import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/**
 * Picking a file and getting it into the shape the backend wants.
 *
 * Both upload routes take a `data:<mime>;base64,…` string in a JSON body rather than multipart,
 * so everything here ends in one. The KYC route additionally checks the declared MIME against
 * the file's real magic bytes and caps it at 5 MB — which is why the type comes from the picker's
 * own report and is never guessed from the extension.
 */

export type PickedFile = {
  /** `data:<mime>;base64,…`, ready to POST. */
  dataUrl: string;
  filename: string;
  /** Bytes, so a caller can refuse an oversized file before spending a round trip on it. */
  bytes: number;
};

/** The KYC route's own limit. Checked here so the failure is instant and local. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** The longest side a listing or profile photo is stored at: wider than any screen shows it. */
const MAX_PHOTO_SIDE = 1600;

/**
 * A camera photo scaled down to MAX_PHOTO_SIDE before upload. Nothing resizes photos on the way
 * (MinIO serves them as stored), so every card on every phone was downloading and decoding a
 * full-resolution 12 MP picture. A photo already small enough is left as picked. The resizer is
 * loaded on demand: on a build without it, or if it fails, the photo goes up as it was.
 */
async function shrinkForUpload(asset: ImagePicker.ImagePickerAsset): Promise<{ base64: string; mime?: string }> {
  const original = { base64: asset.base64 ?? '', mime: undefined };
  const longest = Math.max(asset.width || 0, asset.height || 0);
  if (Platform.OS === 'web' || !asset.uri || longest <= MAX_PHOTO_SIDE) return original;
  try {
    const { manipulateAsync, SaveFormat } = await import('expo-image-manipulator');
    const resize = (asset.width || 0) >= (asset.height || 0) ? { width: MAX_PHOTO_SIDE } : { height: MAX_PHOTO_SIDE };
    const out = await manipulateAsync(asset.uri, [{ resize }], { compress: 0.75, format: SaveFormat.JPEG, base64: true });
    return out.base64 ? { base64: out.base64, mime: 'image/jpeg' } : original;
  } catch {
    return original;
  }
}

export class PickCancelled extends Error {
  constructor() {
    super('cancelled');
    this.name = 'PickCancelled';
  }
}

/**
 * The image type a base64 payload really is, from its leading bytes, or null if unrecognised.
 * These are the same magic numbers the backend checks in lib/imageUpload.ts, read in their
 * base64 spelling so nothing has to be decoded.
 */
export function sniffImageType(base64: string): string | null {
  if (base64.startsWith('/9j/')) return 'image/jpeg'; // FF D8 FF
  if (base64.startsWith('iVBORw0KGgo')) return 'image/png'; // 89 50 4E 47 0D 0A 1A 0A
  if (base64.startsWith('R0lGODdh') || base64.startsWith('R0lGODlh')) return 'image/gif'; // GIF87a / GIF89a
  // RIFF....WEBP. "W" shares a base64 group with a size byte, but bytes 9-11 ("EBP") are a whole
  // group of their own: base64 characters 12-15, "RUJQ".
  if (base64.startsWith('UklGR') && base64.slice(12, 16) === 'RUJQ') return 'image/webp';
  return null;
}

/** Roughly how many bytes a base64 payload decodes to, without decoding it. */
function decodedBytes(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

export type CaptureSource = 'camera' | 'library';

async function launchLibrary(options: ImagePicker.ImagePickerOptions) {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('aangan needs access to your photos to upload one.');
  }
  return ImagePicker.launchImageLibraryAsync(options);
}

/**
 * Opens the camera. On Android the app deliberately declares no CAMERA permission, so this goes
 * through the phone's own camera app, which needs none; iOS asks once, with the reason in
 * Info.plist.
 */
async function launchCamera(options: ImagePicker.ImagePickerOptions) {
  if (Platform.OS !== 'android') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error('aangan needs the camera to take this. You can choose from your gallery instead.');
    }
  }
  return ImagePicker.launchCameraAsync(options);
}

/**
 * Photo from the library or the camera, already downscaled.
 *
 * `quality` and the edit step matter more than they look: a modern phone camera produces a file
 * several times the server's limit, and base64 inflates it by another third. Shrinking before
 * encoding is what keeps a listing photo from failing on a 4G connection.
 */
export async function pickImage(
  options: {
    aspect?: [number, number];
    source?: CaptureSource;
    /** Which camera a capture opens. A selfie wants the front one, a shot of a property the back. */
    facing?: 'front' | 'back';
  } = {}
): Promise<PickedFile> {
  const result =
    options.source === 'camera'
      ? await launchCamera({ mediaTypes: ['images'], quality: 0.7, base64: true, exif: false, cameraType: options.facing === 'back' ? ImagePicker.CameraType.back : ImagePicker.CameraType.front })
      : await launchLibrary({
          mediaTypes: ['images'],
          quality: 0.7,
          base64: true,
          allowsEditing: true,
          // Android's cropper is free-form unless told otherwise; a profile photo wants a square.
          aspect: options.aspect,
          exif: false,
        });

  if (result.canceled) throw new PickCancelled();

  const asset = result.assets[0];
  if (!asset?.base64) {
    throw new Error('That photo could not be read. Try another one.');
  }

  // The type comes from the bytes themselves. Neither the extension nor the picker's own report
  // can be trusted: after the Android crop step the picker hands back a re-encoded JPEG while
  // still reporting the source file's type, and the server — which checks the bytes against the
  // declared type — rejects the mismatch as "not a valid image".
  const shrunk = await shrinkForUpload(asset);
  const mime = shrunk.mime ?? sniffImageType(shrunk.base64) ?? asset.mimeType ?? 'image/jpeg';
  const bytes = decodedBytes(shrunk.base64);
  if (bytes > MAX_UPLOAD_BYTES) {
    throw new Error('That photo is over 5 MB. Choose a smaller one.');
  }

  return {
    dataUrl: `data:${mime};base64,${shrunk.base64}`,
    filename: asset.fileName || `photo.${mime.split('/')[1] || 'jpg'}`,
    bytes,
  };
}

/**
 * Several photos from the library at once (the website's `<input type="file" multiple>`), up to
 * `max`. There is no crop step: the system picker cannot crop when picking more than one. Each
 * photo is checked as pickImage checks one; any that cannot be read or are too big are skipped and
 * reported through `skipped`.
 */
export async function pickImages(max: number): Promise<{ files: PickedFile[]; skipped: string | null }> {
  const limit = Math.max(1, max);
  const result = await launchLibrary({
    mediaTypes: ['images'],
    quality: 0.7,
    base64: true,
    allowsMultipleSelection: true,
    selectionLimit: limit,
    orderedSelection: true,
    exif: false,
  });
  if (result.canceled) throw new PickCancelled();

  const files: PickedFile[] = [];
  let skipped: string | null = null;
  for (const asset of result.assets.slice(0, limit)) {
    if (!asset?.base64) {
      skipped = 'That photo could not be read. Try another one.';
      continue;
    }
    const shrunk = await shrinkForUpload(asset);
    const mime = shrunk.mime ?? sniffImageType(shrunk.base64) ?? asset.mimeType ?? 'image/jpeg';
    const bytes = decodedBytes(shrunk.base64);
    if (bytes > MAX_UPLOAD_BYTES) {
      skipped = 'That photo is over 5 MB. Choose a smaller one.';
      continue;
    }
    files.push({
      dataUrl: `data:${mime};base64,${shrunk.base64}`,
      filename: asset.fileName || `photo.${mime.split('/')[1] || 'jpg'}`,
      bytes,
    });
  }
  return { files, skipped };
}

/** An identity or registration document — JPEG, PNG or PDF, which is what the KYC route accepts. */
export async function pickDocument(): Promise<PickedFile> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['image/jpeg', 'image/png', 'application/pdf'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled) throw new PickCancelled();

  const asset = result.assets[0];
  if (!asset) throw new PickCancelled();

  if (asset.size != null && asset.size > MAX_UPLOAD_BYTES) {
    throw new Error('That file is over 5 MB. Scan it at a lower quality and try again.');
  }

  const base64 = await readAsBase64(asset.uri);
  const mime = asset.mimeType || 'application/pdf';
  const bytes = decodedBytes(base64);
  if (bytes > MAX_UPLOAD_BYTES) {
    throw new Error('That file is over 5 MB. Scan it at a lower quality and try again.');
  }

  return {
    dataUrl: `data:${mime};base64,${base64}`,
    filename: asset.name || 'document',
    bytes,
  };
}

/**
 * Reads a local file URI as base64.
 *
 * fetch + FileReader rather than expo-file-system, because it works unchanged on web (where the
 * picker hands back a blob: URL) and avoids another native dependency for one function.
 */
async function readAsBase64(uri: string): Promise<string> {
  const res = await fetch(uri);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('That file could not be read.'));
    reader.onload = () => {
      const out = String(reader.result);
      // FileReader gives back a full data URL; the caller re-wraps it with the type it trusts.
      const comma = out.indexOf(',');
      resolve(comma >= 0 ? out.slice(comma + 1) : out);
    };
    reader.readAsDataURL(blob);
  });
}

/** Verification videos: the server accepts MP4, MOV and WebM up to this size. */
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
/** Long enough to walk round a car and show the plate; short enough to fit the cap at phone quality. */
export const MAX_VIDEO_SECONDS = 30;

export type PickedVideo = {
  blob: Blob;
  mime: string;
  filename: string;
  bytes: number;
};

function videoMime(reported: string | undefined | null, name: string): string {
  const r = (reported ?? '').toLowerCase();
  if (r === 'video/mp4' || r === 'video/quicktime' || r === 'video/webm') return r;
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'mov') return 'video/quicktime';
  if (ext === 'webm') return 'video/webm';
  return 'video/mp4';
}

/**
 * A short video from the camera or the gallery, read as a Blob so it can go up as the raw body.
 *
 * Quality is held at medium and the length at 30 seconds on purpose: a full-quality phone clip is
 * far past the 25 MB cap, and the cap is what the server (and the nginx in front of it) enforces.
 */
export async function pickVideo(source: CaptureSource): Promise<PickedVideo> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['videos'],
    videoMaxDuration: MAX_VIDEO_SECONDS,
    videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
    videoExportPreset: ImagePicker.VideoExportPreset.MediumQuality,
    allowsEditing: false,
  };
  const result = source === 'camera' ? await launchCamera(options) : await launchLibrary(options);

  if (result.canceled) throw new PickCancelled();
  const asset = result.assets[0];
  if (!asset) throw new PickCancelled();

  if (asset.fileSize != null && asset.fileSize > MAX_VIDEO_BYTES) {
    throw new Error('That video is over 25 MB. Record a shorter clip, up to 30 seconds.');
  }

  const blob = await (await fetch(asset.uri)).blob();
  if (blob.size > MAX_VIDEO_BYTES) {
    throw new Error('That video is over 25 MB. Record a shorter clip, up to 30 seconds.');
  }
  const filename = asset.fileName || `vehicle.${asset.uri.split('.').pop() || 'mp4'}`;
  return { blob, mime: videoMime(asset.mimeType ?? blob.type, filename), filename, bytes: blob.size };
}
