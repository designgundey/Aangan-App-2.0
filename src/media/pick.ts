import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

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

/**
 * Photo from the library, already downscaled.
 *
 * `quality` and the edit step matter more than they look: a modern phone camera produces a file
 * several times the server's limit, and base64 inflates it by another third. Shrinking before
 * encoding is what keeps a listing photo from failing on a 4G connection.
 */
export async function pickImage(options: { aspect?: [number, number] } = {}): Promise<PickedFile> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('aangan needs access to your photos to upload one.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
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
  const mime = sniffImageType(asset.base64) ?? asset.mimeType ?? 'image/jpeg';
  const bytes = decodedBytes(asset.base64);
  if (bytes > MAX_UPLOAD_BYTES) {
    throw new Error('That photo is over 5 MB. Choose a smaller one.');
  }

  return {
    dataUrl: `data:${mime};base64,${asset.base64}`,
    filename: asset.fileName || `photo.${mime.split('/')[1] || 'jpg'}`,
    bytes,
  };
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
