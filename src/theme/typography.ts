import { Platform } from 'react-native';

/**
 * Font families registered in app/_layout.tsx.
 *
 * The design uses Bricolage Grotesque for display type and Instrument Sans for
 * UI text. Neither ships Devanagari or Bengali glyphs, so `fontFor()` swaps in
 * Noto Sans for those scripts — mirroring the font stack in the prototype CSS.
 */
export const fonts = {
  displayBold: 'Bricolage_700Bold',
  displayBlack: 'Bricolage_800ExtraBold',
  displaySemi: 'Bricolage_600SemiBold',

  body: 'Instrument_400Regular',
  bodyMedium: 'Instrument_500Medium',
  bodySemi: 'Instrument_600SemiBold',
  bodyBold: 'Instrument_700Bold',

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
