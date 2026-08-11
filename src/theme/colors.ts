/**
 * Colour tokens — lifted verbatim from the 1 Darjeeling v2 design handoff.
 * Do not invent new colours; add a token here if the design introduces one.
 */
export const colors = {
  /** App canvas — warm off-white */
  bg: '#FAFAF7',
  /** Canvas behind the phone frames in the handoff (used for web preview only) */
  canvas: '#E9E7E2',

  /** Brand green — primary actions, active nav, prices */
  green: '#2C5E3B',
  greenDeep: '#1E4029',
  /** Lime "sticker" accent */
  lime: '#C6E86B',
  limeInk: '#1E3312',
  /** Near-black ink — dark surfaces, headings */
  ink: '#17211B',
  /** Warm off-white used as text on dark surfaces */
  cream: '#F4F1E7',
  /** Terracotta — secondary accent, alerts, culture */
  orange: '#E07B39',
  orangeSoft: '#FBEED9',
  orangeInk: '#A86416',
  danger: '#B0483A',

  /** Text */
  text: '#17211B',
  textBody: '#4C473B',
  textMuted: '#75705F',
  textFaint: '#9A958A',
  textMono: '#8F8A7C',
  textOnDarkMuted: '#BFD3B3',
  textOnDarkFaint: '#8F9A8A',
  textOnDarkSoft: '#DCE8D4',
  navInactiveDark: '#7D8A7F',

  /** Surfaces & lines */
  surface: '#FFFFFF',
  border: '#ECEAE2',
  borderStrong: '#D9D5CA',
  borderDashed: '#C9C4B6',

  /** Tinted surfaces */
  greenTint: '#EEF3EC',
  greenTintBorder: '#C9D6BF',
  sage: '#9DBE8D',
  sageSoft: '#DCE8D4',

  /** Placeholder blocks (photos not yet supplied) */
  phA: '#E6E3DB',
  phB: '#EFECE5',

  /** Translucent helpers */
  onDarkLine: 'rgba(244,241,231,0.30)',
  onDarkLineSoft: 'rgba(244,241,231,0.16)',
  onDarkFill: 'rgba(244,241,231,0.08)',
  onDarkFillStrong: 'rgba(244,241,231,0.12)',
  onDarkGlass: 'rgba(244,241,231,0.14)',
  limeGlow: 'rgba(198,232,107,0.30)',
} as const;

export type ColorToken = keyof typeof colors;
