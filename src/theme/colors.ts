/**
 * BRIDGE (2026-12-02, docs/REDESIGN_PLAN_2026-12-01.md): the old green and grey-green values below now
 * hold the redesign's default Mitti light colours (src/ag/tokens.ts coloursFor('mitti', 'light')), so
 * screens not yet moved to `useAg()` already read as the same product. They do not follow the
 * person's theme or dark mode; each screen does once it reads `useAg()`. This file goes in Phase 6.
 *
 * Colour tokens — the web app's palette (frontend/src/index.css `:root` and the
 * `pine`/`flag`/`gold`/`mist`/`ink` scales in frontend/tailwind.config.js).
 *
 * The native app's own v2 handoff palette (lime stickers, terracotta, warm
 * greys) was replaced wholesale so the app reads as the same product as the
 * site. The key names are the handoff's and are deliberately unchanged — 55
 * files build `StyleSheet.create` at module scope off `colors.*`, so renaming
 * would touch nearly every file for no visual gain. Where a handoff token has
 * no web counterpart it maps to the nearest web role, noted inline.
 *
 * Prefer the web-named aliases at the bottom in new code.
 */

/** Pine — the website's brand teal (tailwind `pine`). Accents, icons, links, prices. */
const PINE = '#856F40';
const PINE_DARK = '#5E4F2E';
const PINE_LIGHT = '#A49370';
/** Flag red — the loudest action colour: Book Now, sign in, active nav. */
const FLAG = '#C42E2E';
/** Gold — ratings, badges, fees. */
const GOLD = '#F0B90B';
/** Mist — the neutral surface fill. */
const MIST = '#F3F1EC';
const INK = '#111111';
const INK_SOFT = '#454545';
const LINE = '#E4E4E4';

/** Button green — every filled button in the app and on the website (set Oct 2026). */
const BUTTON = '#856F40';

export const colors = {
  /** Filled buttons: primary actions everywhere, white label on it. */
  button: BUTTON,
  /** App canvas — warm off-white (`--bg`) */
  bg: '#FFFFFF',
  /** Canvas behind the phone frames in the handoff (web preview only) */
  canvas: '#EEEBE4',

  /** Brand teal (the website's `pine`) — accents, icons, active nav, prices. Buttons use `button`. */
  green: PINE,
  /** Chip label, as the website's `.chip`. */
  chipInk: '#5E4F2E',
  greenDeep: PINE_DARK,
  /**
   * Was the lime "sticker" accent. The site has no lime; its bright accent is
   * gold, so sticker surfaces become gold with ink on top.
   */
  lime: GOLD,
  limeInk: INK,
  /** Near-black ink — dark surfaces, headings */
  ink: INK,
  /** Text on dark surfaces. The site uses plain white, not the handoff's cream. */
  cream: '#FFFFFF',
  /**
   * Was terracotta (secondary accent, alerts, culture). The site's secondary
   * accent is flag red, so these map onto the red ramp.
   */
  orange: FLAG,
  orangeSoft: '#F9E9E9',
  orangeInk: '#8F2222',
  danger: FLAG,

  /** Text */
  text: INK,
  textBody: INK_SOFT,
  textMuted: '#6B6B6B',
  textFaint: '#9A9AA2',
  textMono: '#6B6B6B',
  textOnDarkMuted: '#D6E0DA',
  textOnDarkFaint: '#A8B5AE',
  textOnDarkSoft: MIST,
  navInactiveDark: '#A8B5AE',

  /** Surfaces & lines */
  surface: '#FFFFFF',
  border: LINE,
  borderStrong: '#B8B8B8',
  borderDashed: '#B8B8B8',

  /** Tinted surfaces */
  greenTint: MIST,
  greenTintBorder: '#E9E5DD',
  sage: PINE_LIGHT,
  sageSoft: MIST,

  /** Placeholder blocks (photos not yet supplied) */
  phA: '#EEEBE4',
  phB: MIST,

  /** Translucent helpers — white on dark, matching the site's overlays */
  onDarkLine: 'rgba(255,255,255,0.30)',
  onDarkLineSoft: 'rgba(255,255,255,0.16)',
  onDarkFill: 'rgba(255,255,255,0.08)',
  onDarkFillStrong: 'rgba(255,255,255,0.12)',
  onDarkGlass: 'rgba(255,255,255,0.14)',
  limeGlow: 'rgba(240,185,11,0.30)',

  /**
   * Call-to-action fill and the ink on it. Was a mint gradient; now the button teal, flat, as the
   * website's buttons are. Every primary CTA on
   * the home screen and the search sheet uses this one pair, so retuning the CTAs is one edit.
   */
  ctaFrom: BUTTON,
  ctaTo: BUTTON,
  ctaInk: '#FFFFFF',

  /* ---- Web-named aliases. Prefer these in new code. ---- */
  pine: PINE,
  pineDark: PINE_DARK,
  pineLight: PINE_LIGHT,
  flag: FLAG,
  gold: GOLD,
  mist: MIST,
  inkSoft: INK_SOFT,
  line: LINE,
  muted: '#6B6B6B',
} as const;

export type ColorToken = keyof typeof colors;
