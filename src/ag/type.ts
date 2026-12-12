/**
 * The website's type scale (aangan.css), one role per place a size is used. Noto Sans in three
 * weights (400/500/600), as the website renders after Google Sans Flex. Letter spacing in em on the
 * website is turned into points here (em × size).
 */
import type { TextStyle } from 'react-native';

import type { AgColours } from './tokens';

export const FONT = {
  400: 'NotoSans_400Regular',
  500: 'NotoSans_500Medium',
  600: 'NotoSans_600SemiBold',
} as const;

type Role = {
  weight: 400 | 500 | 600;
  size: number;
  line: number;
  /** In points. */
  spacing?: number;
  colour: keyof AgColours;
  upper?: boolean;
};

const em = (v: number, size: number) => Math.round(v * size * 100) / 100;

export const ROLES = {
  /** .ag-hero h1 */
  hero: { weight: 500, size: 40, line: 46, spacing: em(-0.035, 40), colour: 'ink7' },
  /** .ag-pagehead h1 */
  pageTitle: { weight: 500, size: 34, line: 38, spacing: em(-0.03, 34), colour: 'ink7' },
  /** .ag-q h1: one question per screen */
  question: { weight: 500, size: 24, line: 32, spacing: em(-0.02, 24), colour: 'ink7' },
  /** .ag-sechead h2 */
  section: { weight: 500, size: 18, line: 24, spacing: em(-0.01, 18), colour: 'inkStrong' },
  /** .ag-box h2/h3, .ag-tile b */
  boxTitle: { weight: 500, size: 16, line: 24, spacing: 0.15, colour: 'inkStrong' },
  /** .ag-card .name, .ag-price, .ag-menu rows */
  lead: { weight: 500, size: 16, line: 22, colour: 'inkStrong' },
  /** .ag-lead: a lead paragraph */
  leadText: { weight: 500, size: 16, line: 24, colour: 'inkStrong' },
  /** .ag-hero p and running text */
  body: { weight: 400, size: 15, line: 22, colour: 'ink7' },
  /** .ag-small */
  small: { weight: 400, size: 14, line: 20, spacing: 0.25, colour: 'inkMuted' },
  /** .ag-card .meta */
  meta: { weight: 400, size: 13, line: 18, colour: 'inkMuted' },
  /** .ag-field .hint, .ag-price .unit */
  hint: { weight: 400, size: 12, line: 16, colour: 'inkMuted' },
  /** .ag-tile span */
  tileSub: { weight: 400, size: 12, line: 16, spacing: 0.4, colour: 'inkMuted' },
  /** .ag-err */
  error: { weight: 400, size: 12, line: 16, spacing: 0.4, colour: 'fail' },
  /** .ag-eyebrow */
  eyebrow: { weight: 600, size: 12, line: 16, spacing: em(0.06, 12), colour: 'r', upper: true },
  /** .ag-field label */
  label: { weight: 500, size: 14, line: 20, spacing: 0.1, colour: 'inkStrong' },
  /** .ag-in */
  input: { weight: 400, size: 16, line: 24, spacing: 0.3, colour: 'inkStrong' },
  /** .ag-btn */
  // Button labels follow the iOS sizes in theme `button`: 17 large, 15 medium, 13 small, all semibold.
  button: { weight: 600, size: 17, line: 22, spacing: -0.2, colour: 'inkStrong' },
  /** .ag-btn.primary */
  buttonPrimary: { weight: 600, size: 17, line: 22, spacing: -0.2, colour: 'onR' },
  /** .ag-btn.sm, .ag-chip */
  buttonSmall: { weight: 600, size: 15, line: 20, spacing: -0.1, colour: 'inkStrong' },
  buttonCompact: { weight: 600, size: 13, line: 18, spacing: 0, colour: 'inkStrong' },
  /** .ag-seg buttons, .ag-seeall (600 there) */
  segment: { weight: 500, size: 14, line: 20, colour: 'inkStrong' },
  /** .ag-badge */
  badge: { weight: 600, size: 11, line: 14, colour: 'onR' },
  /** .ag-status, .ag-tab */
  tag: { weight: 500, size: 12, line: 16, spacing: 0.5, colour: 'pending' },
  /** .ag-stepper .n */
  count: { weight: 500, size: 28, line: 34, colour: 'inkStrong' },
  /** .ag-bookbar .pp b */
  price: { weight: 500, size: 20, line: 26, colour: 'inkStrong' },
} satisfies Record<string, Role>;

export type TextRole = keyof typeof ROLES;

/** The text style for a role in these colours. */
export function textStyle(role: TextRole, c: AgColours): TextStyle {
  const r: Role = ROLES[role];
  return {
    fontFamily: FONT[r.weight],
    fontSize: r.size,
    lineHeight: r.line,
    letterSpacing: r.spacing ?? 0,
    color: c[r.colour],
    ...(r.upper ? { textTransform: 'uppercase' } : null),
  };
}
