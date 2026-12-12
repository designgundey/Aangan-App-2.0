import { NotoSansBengali_500Medium } from '@expo-google-fonts/noto-sans-bengali/500Medium';
import { NotoSansBengali_700Bold } from '@expo-google-fonts/noto-sans-bengali/700Bold';
import { NotoSansDevanagari_500Medium } from '@expo-google-fonts/noto-sans-devanagari/500Medium';
import { NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari/700Bold';
import * as Font from 'expo-font';

import type { Script } from '@/theme';

/**
 * The Devanagari (Hindi, Nepali) and Bengali faces, loaded only for a reader of those languages:
 * they were 4 of the 12 fonts loaded before the first screen on every launch, English included.
 * The names are the ones src/theme/typography.ts and AgText use.
 */
const FACES: Record<Exclude<Script, 'latin'>, Record<string, number>> = {
  devanagari: { Devanagari_500Medium: NotoSansDevanagari_500Medium, Devanagari_700Bold: NotoSansDevanagari_700Bold },
  bengali: { Bengali_500Medium: NotoSansBengali_500Medium, Bengali_700Bold: NotoSansBengali_700Bold },
};

const loading: Partial<Record<Script, Promise<void>>> = {};

/** Resolves once the script's faces are ready (at once for Latin, which the root layout loads). */
export function loadScriptFonts(script: Script): Promise<void> {
  if (script === 'latin') return Promise.resolve();
  loading[script] ??= Font.loadAsync(FACES[script]).catch(() => {
    // Without them the phone's own font draws the letters; try again next time.
    delete loading[script];
  });
  return loading[script]!;
}
