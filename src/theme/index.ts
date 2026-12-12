export { fonts, mono, fontFor, MAX_FONT_SCALE, indicLineHeight } from './typography';
export type { Script } from './typography';
export { breakpoints, contentMax, readingMax, formMax, layoutFor, useLayout, pick } from './layout';
export type { Breakpoint, Layout } from './layout';

/**
 * Corner radii, retuned to how the site actually rounds things: `rounded-full`
 * on pills/buttons/badges/avatars, and a coarse 12/16/24/28 ladder everywhere
 * else. The handoff's finer 12–22 ladder collapsed into that, so several keys
 * below now share a value — they are kept as distinct names because the screens
 * still reference them, and because they say what the surface is.
 */
export const radius = {
  /** Pills, buttons, badges, icon buttons — and the site's `.chip`, which is one. */
  pill: 999,
  chip: 999,
  /** Text inputs and square-ish small controls. */
  input: 12,
  /** Cards and grid tiles. */
  card: 16,
  /** Hero panels, big CTA banners, form panels. */
  panel: 24,
  /** The top corners of a bottom sheet. */
  sheet: 28,

  cardSm: 16,
  cardXs: 16,
  tile: 16,
  tileSm: 12,
  /** The site's avatars are circular. */
  avatar: 999,
  hero: 24,
} as const;

/**
 * The button system, on Apple's iOS sizes (Human Interface Guidelines, UIButton.Configuration).
 * Every button in the app reads its size from here; see docs/BUTTONS.md.
 *
 * main    - "large": the one page action (Reserve, Sign in, Pay, Next). 50 tall, 17 label.
 * small   - "medium": buttons in cards, lists and footers (View details, Confirm). 44 tall, 15 label.
 * compact - "small": inline buttons beside text or in a field (the search bar's Search). 34 tall,
 *           13 label; its tap area is padded out to `touch` (44).
 *
 * Labels are semibold, sentence case. Every button is a capsule. Pressed, a button dims to
 * `pressedOpacity` (the filled accent one darkens instead); disabled, it fades to `disabledOpacity`.
 */
export const button = {
  // padX: the space before and after the label, roomy at every size (2026-12-12 standard).
  main: { height: 50, font: 17, padX: 28 },
  small: { height: 44, font: 15, padX: 22 },
  compact: { height: 34, font: 13, padX: 16 },
  radius: 999,
  pressedOpacity: 0.7,
  disabledOpacity: 0.4,
} as const;

/**
 * The smallest thing a thumb should have to hit: chips, pills, icon buttons, close and back
 * buttons are at least this tall (and round icon buttons this wide). Apple's minimum touch
 * target; the website uses the same 44px on phones.
 */
export const touch = 44;

/** Horizontal gutter used by nearly every screen in the design (22px). */
export const gutter = 22;

/**
 * Height of the phone bottom nav, excluding the home-indicator inset — the
 * site's `--bottom-nav-h` minus its `env(safe-area-inset-bottom)` term.
 *
 * The nav is an overlay rather than a tab navigator, so nothing insets the
 * screen for it automatically: anything scrolling or pinned above the bar must
 * offset by this plus the bottom inset.
 */
// The floating pill bar: 64 tall plus a little air above it. The gap below it is the safe-area
// inset (at least 10), added wherever this is used.
/** The tab bar's height above the safe area (src/ag/chrome.tsx AgTabBar, the website's --tabbar-h). */
// The floating tab capsule: 60 tall, its border, and the gap under it (screens pad by this plus the safe area).
export const bottomNavH = 74;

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
