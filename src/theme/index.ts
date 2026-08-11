export { colors } from './colors';
export { fonts, mono, fontFor } from './typography';
export type { Script } from './typography';
export { breakpoints, contentMax, readingMax, formMax, layoutFor, useLayout, pick } from './layout';
export type { Breakpoint, Layout } from './layout';

/** Corner radii used across the design. */
export const radius = {
  chip: 999,
  card: 22,
  cardSm: 18,
  cardXs: 16,
  tile: 14,
  tileSm: 12,
  sheet: 28,
  avatar: 20,
  hero: 24,
} as const;

/** Horizontal gutter used by nearly every screen in the design (22px). */
export const gutter = 22;

/** Standard elevation for the raised "most loved" style cards. */
export const shadow = {
  card: {
    shadowColor: '#17211B',
    shadowOpacity: 0.06,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  search: {
    shadowColor: '#17211B',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  sheet: {
    shadowColor: '#17211B',
    shadowOpacity: 0.3,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: -12 },
    elevation: 20,
  },
} as const;
