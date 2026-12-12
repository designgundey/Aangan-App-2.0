/**
 * The website's design tokens (1darjeelingvv1 frontend/src/styles/aangan.css), for the app.
 *
 * The names follow the CSS variables in camelCase (`--ink-strong` → `inkStrong`), so a line of the
 * website maps to a line here. The colours that follow the theme are derived from one accent exactly
 * as the website's lib/theme.ts `varsFor` does, in light and in dark. Screens never write a colour:
 * they read these through `useAg()` (ThemeProvider.tsx).
 */
import { contrast, mix, PALETTES, readableOnLight } from '@/lib/businessTheme';

export type Mode = 'light' | 'dark';

/** What the app shows when the person has not picked a colour (the website's DEFAULT_THEME). */
export const DEFAULT_THEME = 'mitti';
/** The red Studio 1947 set: aangan.css's own values, with no derived overrides. */
export const RED_THEME = 'studio1947';

const HEX = /^#[0-9a-f]{6}$/i;

/** A palette key or a "#RRGGBB" of the person's own. */
export const isThemeKey = (key: unknown): key is string =>
  typeof key === 'string' && (HEX.test(key) || PALETTES.some((p) => p.key === key));

/** The colour a theme key stands for. */
export function accentOf(key: string): string {
  if (HEX.test(key)) return key.toUpperCase();
  return (PALETTES.find((p) => p.key === key) ?? PALETTES.find((p) => p.key === DEFAULT_THEME)!).accent;
}

/** The colours that follow the theme (aangan.css :root brand and warm surfaces). */
export type ThemeColours = {
  /** The accent as a label or outline (text, outline and tinted buttons, links): always readable on the page and on rTint. Set in coloursFor. */
  rInk?: string;
  r: string;
  rPress: string;
  rTint: string;
  star: string;
  cremeHi: string;
  creme: string;
  creme2: string;
  blushHi: string;
  blush: string;
  blush2: string;
  warmline: string;
};

/** Every colour a screen may use. */
export type AgColours = ThemeColours & {
  rInk: string;
  onR: string;
  ink7: string;
  inkStrong: string;
  inkMuted: string;
  inkFaint: string;
  page: string;
  surface: string;
  soft: string;
  hairline: string;
  outline: string;
  controlOff: string;
  ok: string;
  okBg: string;
  pending: string;
  pendingBg: string;
  fail: string;
  failBg: string;
  failLine: string;
};

/** aangan.css :root, the red light set. */
const RED_LIGHT: ThemeColours = {
  r: '#E60000', rPress: '#B80000', rTint: '#FDF0F0', star: '#E60000',
  cremeHi: '#FFFBF6', creme: '#FFF8EF', creme2: '#FBEFDD',
  blushHi: '#FFF6F4', blush: '#FDECEA', blush2: '#F9D9D5', warmline: '#F1E2D3',
};

/** Dark mode's surfaces: Sundargaan's Kalo charcoal (css/pages.css, html[data-theme="kalo"]), the brand red kept. */
const RED_DARK: ThemeColours = {
  r: '#E60000', rPress: '#B80000', rTint: '#2A2421', star: '#E60000',
  cremeHi: '#2A2723', creme: '#211E1B', creme2: '#2E2A26',
  blushHi: '#2A2723', blush: '#1F1C19', blush2: '#3A3530', warmline: '#3A3530',
};

const NEUTRAL_LIGHT = {
  onR: '#FFFFFF',
  ink7: '#454545', inkStrong: '#111111', inkMuted: '#6B6B6B', inkFaint: '#9A9AA2',
  page: '#FFFFFF', surface: '#FFFFFF', soft: '#F5F5F5',
  hairline: '#E4E4E4', outline: '#B8B8B8', controlOff: '#8A8A8A',
  ok: '#15803D', okBg: '#E7F7EC', pending: '#B45309', pendingBg: '#FFF6E5',
  fail: '#B42318', failBg: '#FDECEA', failLine: '#F4C7C3',
};

const NEUTRAL_DARK: typeof NEUTRAL_LIGHT = {
  onR: '#FFFFFF',
  ink7: '#E9E2D6', inkStrong: '#F7F2EA', inkMuted: '#B4ADA2', inkFaint: '#8F887D',
  page: '#1B1917', surface: '#25221F', soft: '#2E2A26',
  hairline: '#3A3530', outline: '#4A443D', controlOff: '#3A3530',
  // Dark keeps the brighter red for failures; the light one is darker for contrast.
  ok: '#15803D', okBg: '#12301F', pending: '#B45309', pendingBg: '#33270F',
  fail: '#D92D20', failBg: '#3A1614', failLine: '#F4C7C3',
};

const DARK_PAGE = '#1B1917';

/**
 * Dark mode's button fill: white still reads on it (4.5:1) and it still stands out from the dark
 * page (3:1). Too light, it is darkened; too dark, it is lightened. Most accents already fit.
 */
export function fillForDark(accent: string): string {
  for (let t = 0; t <= 0.6; t += 0.01) {
    const down = t ? mix(accent, '#000000', t) : accent;
    if (contrast(down, '#FFFFFF') >= 4.5 && contrast(down, DARK_PAGE) >= 3) return down;
    const up = mix(accent, '#FFFFFF', t);
    if (contrast(up, '#FFFFFF') >= 4.5 && contrast(up, DARK_PAGE) >= 3) return up;
  }
  return accent;
}

/**
 * The accent as a label or outline (rInk): moved toward white (dark mode) or black (light mode)
 * until it reads 4.5:1 on every background given, the page and the tinted fill.
 */
export function inkOn(accent: string, backs: string[], dark: boolean): string {
  const toward = dark ? '#FFFFFF' : '#000000';
  for (let t = 0; t <= 1; t += 0.02) {
    const c = t ? mix(accent, toward, t) : accent;
    if (backs.every((b) => contrast(c, b) >= 4.5)) return c;
  }
  return toward;
}

/** The website's varsFor: every theme colour from one picked accent. */
export function themeColoursFor(picked: string, dark: boolean): ThemeColours {
  const accent = dark ? fillForDark(picked) : readableOnLight(picked);
  return {
    r: accent,
    rPress: mix(accent, '#0B0A08', 0.32),
    rTint: dark ? mix(accent, '#1F1C19', 0.9) : mix(accent, '#FFFFFF', 0.95),
    star: accent,
    cremeHi: dark ? mix(accent, '#2A2723', 0.97) : mix(accent, '#FFFFFF', 0.975),
    creme: dark ? mix(accent, '#211E1B', 0.97) : mix(accent, '#FFFFFF', 0.955),
    creme2: dark ? mix(accent, '#2E2A26', 0.95) : mix(accent, '#FFFFFF', 0.86),
    blushHi: dark ? mix(accent, '#2A2723', 0.96) : mix(accent, '#FFFFFF', 0.965),
    blush: dark ? mix(accent, '#1F1C19', 0.96) : mix(accent, '#FFFFFF', 0.9),
    blush2: dark ? mix(accent, '#3A3530', 0.92) : mix(accent, '#FFFFFF', 0.8),
    warmline: dark ? mix(accent, '#3A3530', 0.92) : mix(accent, '#FFFFFF', 0.82),
  };
}

/**
 * The colours for a theme key and mode, as the website paints them: red keeps aangan.css's own set
 * (in dark mode only its brand colours are pinned over the dark surfaces); every other key, the
 * default Mitti too, is derived. An unknown key falls back to the default.
 */
export function coloursFor(key: string | null | undefined, mode: Mode): AgColours {
  const dark = mode === 'dark';
  const neutral = dark ? NEUTRAL_DARK : NEUTRAL_LIGHT;
  const k = isThemeKey(key) ? key : DEFAULT_THEME;
  let theme: ThemeColours;
  if (k === RED_THEME) {
    theme = dark ? { ...RED_DARK, r: RED_LIGHT.r, rPress: RED_LIGHT.rPress, star: RED_LIGHT.star } : RED_LIGHT;
  } else {
    // A palette may name its own dark-mode accent (Mitti: charcoal on light, the lighter earth on dark).
    const own = dark ? PALETTES.find((p) => p.key === k)?.dark : undefined;
    theme = themeColoursFor(own ?? accentOf(k), dark);
  }
  // rInk: the accent as text and outline, readable on the page and on the tint in this mode.
  return { ...neutral, ...theme, rInk: inkOn(theme.r, [neutral.page, theme.rTint], dark) };
}

/** Shape (aangan.css --r-card, --r-field-area, --pill, the option and status radii). */
export const shape = {
  card: 22,
  fieldArea: 18,
  option: 18,
  status: 8,
  pill: 999,
} as const;

/** The page column (--wmax) and the website's 16px gutter. */
export const layout = {
  wmax: 720,
  gutter: 16,
  /** .ag-main: the gap between a page's blocks. */
  gap: 16,
  /** The tab bar's own height, before the safe area (--tabbar-h). */
  tabbar: 60,
  touch: 44,
} as const;

/** --warmshadow and --shadow-lg, as React Native boxShadow strings (new architecture). */
export function shadowsFor(mode: Mode) {
  return mode === 'dark'
    ? { warm: '0 1px 2px rgba(0,0,0,0.3), 0 8px 22px rgba(0,0,0,0.35)', lg: '0 12px 32px rgba(0,0,0,0.5)' }
    : { warm: '0 1px 2px rgba(120,60,30,0.06), 0 8px 22px rgba(150,70,40,0.08)', lg: '0 12px 32px rgba(23,23,37,0.12)' };
}
