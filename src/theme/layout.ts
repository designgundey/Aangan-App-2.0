import { useWindowDimensions } from 'react-native';

/**
 * One codebase, two form factors. The design is drawn at 390pt, so anything
 * narrower than `tablet` renders exactly as the handoff specifies; wider
 * viewports get the website treatment — centred content, a top nav instead of
 * the bottom tab bar, and multi-column results.
 */
export const breakpoints = {
  tablet: 760,
  desktop: 1100,
} as const;

export type Breakpoint = 'phone' | 'tablet' | 'desktop';

/** Widest the content column ever gets, so text never runs edge-to-edge. */
export const contentMax = 1180;
/** Narrower cap for reading-oriented screens (detail, checkout, forms). */
export const readingMax = 860;
/**
 * Single-column forms and onboarding steps. A login field stretched across a
 * 1440px window is the clearest sign an app was never meant for the web.
 */
export const formMax = 560;

export type Layout = {
  width: number;
  height: number;
  bp: Breakpoint;
  /** Tablet or wider — the point where the phone chrome stops making sense. */
  isWide: boolean;
  /** Desktop only — where the top nav and filter sidebar appear. */
  isDesktop: boolean;
  /** Horizontal page gutter for this width. */
  gutter: number;
  /** Sensible column count for card grids. */
  columns: number;
};

export function layoutFor(width: number, height: number): Layout {
  const bp: Breakpoint =
    width >= breakpoints.desktop ? 'desktop' : width >= breakpoints.tablet ? 'tablet' : 'phone';

  return {
    width,
    height,
    bp,
    isWide: bp !== 'phone',
    isDesktop: bp === 'desktop',
    gutter: bp === 'desktop' ? 40 : bp === 'tablet' ? 30 : 22,
    columns: bp === 'desktop' ? 3 : bp === 'tablet' ? 2 : 1,
  };
}

/** Breakpoint-aware layout metrics. Re-renders on rotate and browser resize. */
export function useLayout(): Layout {
  const { width, height } = useWindowDimensions();
  return layoutFor(width, height);
}

/** Pick a value per breakpoint, falling back to the phone value. */
export function pick<T>(bp: Breakpoint, values: { phone: T; tablet?: T; desktop?: T }): T {
  if (bp === 'desktop') return values.desktop ?? values.tablet ?? values.phone;
  if (bp === 'tablet') return values.tablet ?? values.phone;
  return values.phone;
}
