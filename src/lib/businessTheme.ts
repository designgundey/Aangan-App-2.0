/**
 * A business's own colour (profile.theme): a palette key or a "#RRGGBB" of the host's own, shown on
 * its public page. Kept in step with the website's frontend/src/lib/theme.ts (PALETTES, accentOf,
 * readableOnLight) and the server's backend/src/lib/hostProfile.ts THEME_KEYS / themeOf.
 * No theme means aangan's own colours.
 */

/** `dark`: the accent in dark mode, when the light one is too dark to show on a near-black page. */
export type Palette = { key: string; name: string; en: string; accent: string; dark?: string };

export const PALETTES: Palette[] = [
  // Deepened (2026-12-12) from #947C47 to a warm charcoal, at the user's request: darker, less flat grey.
  { key: 'mitti', name: 'Mitti', en: 'Courtyard Earth', accent: '#4A443C', dark: '#947C47' },
  { key: 'studio1947', name: 'aangan', en: 'Studio 1947 Red', accent: '#E60000' },
  { key: 'rhodo', name: 'Guras', en: 'Rhododendron Bloom', accent: '#A8455A' },
  { key: 'terracotta', name: 'Mato', en: 'Terracotta Clay', accent: '#B5653E' },
  { key: 'saipatri', name: 'Saipatri', en: 'Marigold', accent: '#E08A1E' },
  { key: 'dhendo', name: 'Dhendo', en: 'Finger Millet', accent: '#8A5A3B' },
  { key: 'maya', name: 'Maya', en: 'Cherry Red', accent: '#B0213A' },
  { key: 'tea', name: 'Hario', en: 'Tea Garden Green', accent: '#5E7F4F' },
  { key: 'turmeric', name: 'Poilo', en: 'Turmeric Gold', accent: '#B98A22' },
  { key: 'sandstone', name: 'Gundruk', en: 'Fermented Greens', accent: '#7A7340' },
  { key: 'indigo', name: 'Nil', en: 'Indigo Dye', accent: '#3F5A8A' },
  { key: 'monsoon', name: 'Badal', en: 'Monsoon Slate', accent: '#5B6B78' },
  { key: 'charcoal', name: 'Koila', en: 'Charcoal & Cream', accent: '#5A524A' },
];

const HEX = /^#[0-9a-f]{6}$/i;

/** A palette key or a "#RRGGBB" the server accepts; anything else is no theme. */
export const isThemeKey = (key: unknown): key is string =>
  typeof key === 'string' && (HEX.test(key) || PALETTES.some((p) => p.key === key));

const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c: number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
/** Moves colour `hex` towards `toward` by t (0..1). */
export const mix = (hex: string, toward: string, t: number) => {
  const a = rgbOf(hex);
  const b = rgbOf(toward);
  return toHex(a.map((v, i) => v + (b[i] - v) * t));
};
const luminance = (hex: string) => {
  const [r, g, b] = rgbOf(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast ratio of two colours. */
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/**
 * The accent darkened only as far as white text on it and it as text on white read at WCAG AA
 * (the website's readableOnLight; the app is light only). A colour that already reads is kept.
 */
export function readableOnLight(accent: string): string {
  for (let t = 0; t <= 0.6; t += 0.01) {
    const c = t ? mix(accent, '#0B0A08', t) : accent;
    if (contrast(c, '#FFFFFF') >= 4.6 && contrast(c, mix(c, '#FFFFFF', 0.955)) >= 4.5) return c;
  }
  return mix(accent, '#0B0A08', 0.6);
}

/**
 * `fg` lightened toward white only as far as it takes to read on `bg` at `min` (WCAG AA for small
 * text by default). For dark surfaces, where the website's status colours fall short (2.4–3.3:1).
 */
export function readableOn(fg: string, bg: string, min = 4.5): string {
  for (let t = 0; t <= 1; t += 0.02) {
    const c = t ? mix(fg, '#FFFFFF', t) : fg;
    if (contrast(c, bg) >= min) return c;
  }
  return '#FFFFFF';
}

/** The readable colour for a stored theme, or null for none (aangan's own colours). */
export function businessAccent(key: unknown): string | null {
  if (!isThemeKey(key)) return null;
  const accent = HEX.test(key) ? key.toUpperCase() : PALETTES.find((p) => p.key === key)!.accent;
  return readableOnLight(accent);
}
