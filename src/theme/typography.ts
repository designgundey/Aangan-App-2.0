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
export const fonts = {
  displayBold: 'DMSans_700Bold',
  displayBlack: 'DMSans_800ExtraBold',
  displaySemi: 'DMSans_600SemiBold',

  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodySemi: 'DMSans_600SemiBold',
  bodyBold: 'DMSans_700Bold',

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
