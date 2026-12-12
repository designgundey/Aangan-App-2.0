/**
 * Shrinks a picked photo before it is uploaded, so listings, profiles and feeds load fast and an
 * upload does not fail on a slow connection. A phone photo (often 3-6 MB, 4000 px wide) becomes a
 * JPEG of at most 1600 px on its long side and, where possible, under TARGET_IMAGE_BYTES.
 *
 * It tries the gentlest setting first and steps down only while the result is still too big, so a
 * simple photo keeps its quality and only a busy one is squeezed harder.
 */

/** What an uploaded photo aims to stay under. */
export const TARGET_IMAGE_BYTES = 500 * 1024;

/** Long side in px, and JPEG quality: tried in order until one fits the target. */
const STEPS: { side: number; quality: number }[] = [
  { side: 1600, quality: 0.75 },
  { side: 1600, quality: 0.6 },
  { side: 1280, quality: 0.6 },
  { side: 1024, quality: 0.55 },
  { side: 800, quality: 0.5 },
];

export type CompressedImage = { base64: string; width: number; height: number; bytes: number };

/** Roughly how many bytes a base64 payload decodes to, without decoding it. */
export function base64Bytes(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

/**
 * The resize for one step: the long side down to `side`, never up. Unknown dimensions (0) mean no
 * resize, only re-encoding.
 */
export function resizeFor(width: number, height: number, side: number): { width: number } | { height: number } | null {
  if (!width || !height || Math.max(width, height) <= side) return null;
  return width >= height ? { width: side } : { height: side };
}

export async function compressImage(uri: string, width: number, height: number): Promise<CompressedImage> {
  // Loaded on use, so a build made before this module was added still opens the picker.
  const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
  let best: CompressedImage | null = null;
  for (const step of STEPS) {
    const ctx = ImageManipulator.manipulate(uri);
    const resize = resizeFor(width, height, step.side);
    if (resize) ctx.resize(resize);
    const ref = await ctx.renderAsync();
    try {
      const out = await ref.saveAsync({ compress: step.quality, format: SaveFormat.JPEG, base64: true });
      if (!out.base64) throw new Error('no image data');
      const result = { base64: out.base64, width: out.width, height: out.height, bytes: base64Bytes(out.base64) };
      if (!best || result.bytes < best.bytes) best = result;
      if (result.bytes <= TARGET_IMAGE_BYTES) break;
    } finally {
      ref.release?.();
      ctx.release?.();
    }
  }
  if (!best) throw new Error('That photo could not be read. Try another one.');
  return best;
}
