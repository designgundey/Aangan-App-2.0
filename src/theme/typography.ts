import { Platform } from 'react-native';

/**
 * Font families registered in app/_layout.tsx.
 *
 * DM Sans for both display and UI text, matching the site. The site's CSS asks
 * for "Google Sans" first, but it never imports it — only Google Sans *Code*, a
 * monospace, is fetched — so every browser falls through to the next family in
 * the stack, which is DM Sans. DM Sans is therefore what the site actually
 * renders, and what the app should use.
 *
 * DM Sans ships no Devanagari or Bengali glyphs, so `fontFor()` swaps in Noto
 * Sans for those scripts — as the site's stack does.
 */
/**
 * BRIDGE (2026-12-02, docs/REDESIGN_PLAN_2026-12-01.md): the old DM Sans tokens now name the
 * redesign's Noto Sans, weighted as the website sets type (src/ag/type.ts: only 400, 500 and 600;
 * the old screens lean on weight for their headings, so those take 600, emphasis 600, text 400/500),
 * so screens not yet moved to `AgText` already read alike.
 */
export const fonts = {
  displayBold: 'NotoSans_600SemiBold',
  displayBlack: 'NotoSans_600SemiBold',
  displaySemi: 'NotoSans_500Medium',

  body: 'NotoSans_400Regular',
  bodyMedium: 'NotoSans_500Medium',
  bodySemi: 'NotoSans_600SemiBold',
  bodyBold: 'NotoSans_600SemiBold',

  devanagariMedium: 'Devanagari_500Medium',
  devanagariBold: 'Devanagari_700Bold',
  bengaliMedium: 'Bengali_500Medium',
  bengaliBold: 'Bengali_700Bold',
} as const;

/** Monospace slabs — the design uses ui-monospace / Menlo. */
export const mono = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
}) as string;

export type Script = 'latin' | 'devanagari' | 'bengali';

/**
 * Resolve a font family for the active script.
 * Bold-ish weights map to the Bold cut, everything lighter to Medium.
 */
export function fontFor(family: string, script: Script): string {
  if (script === 'latin') return family;
  const heavy =
    family === fonts.displayBlack ||
    family === fonts.displayBold ||
    family === fonts.displaySemi ||
    family === fonts.bodyBold ||
    family === fonts.bodySemi;
  if (script === 'devanagari') {
    return heavy ? fonts.devanagariBold : fonts.devanagariMedium;
  }
  return heavy ? fonts.bengaliBold : fonts.bengaliMedium;
}

/**
 * The most a phone's own font-size setting may enlarge app text. Android lets people go to 2x; the
 * layout (tab bar, buttons, chips) was drawn for 1x and clipped labels well before that. 1.3x still
 * honours "large text" and keeps every label inside its box.
 */
export const MAX_FONT_SCALE = 1.3;

/**
 * Devanagari and Bengali need about 1.5x the font size per line for the marks above and below the
 * letters; the Latin roles' tighter line heights (1.12-1.3) cut them off on Android.
 */
export function indicLineHeight(fontSize: number | undefined, lineHeight: number | undefined): number | undefined {
  if (!lineHeight || !fontSize) return lineHeight;
  return Math.max(lineHeight, Math.ceil(fontSize * 1.5));
}
