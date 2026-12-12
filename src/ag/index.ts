/**
 * The app's design system: the website's Aangan 2.0 tokens and primitives (docs/REDESIGN_PLAN_2026-12-01.md).
 * Redesigned screens import from here only; the old `@/theme` colours go as each screen moves over.
 */
export * from './primitives';
export { AG_TABBAR_H, AgHeader, BusinessBrowseNote, OwnListingPreview, type ViewAs, AgTabBar, DARK_MODE_SWITCH, PageBack, SwitchPromptHost, TAB_ROOTS, useAgHeaderShown } from './chrome';
export { StepProgress } from './StepProgress';
export { EmptyState } from './EmptyState';
export { VerifiedBadge } from './VerifiedBadge';
export { askToSwitch } from './switchPrompt';
export { Press } from './Press';
export { GuideCard, HomeTiles, ListRow, listingHref, priceParts, SaveHeart, ShopCard, SpotCard, StayCard } from './cards';
export { CategoryTiles, RoundAction, SearchPill, type CategoryTile } from './search';
export { Banners, Grid, HomeSection, JoinCard, SearchRow, SeeAllLink } from './home';
export { AgScope, ThemeProvider, useAg, useAgStyles, useAgTheme, type Ag } from './ThemeProvider';
export { accentOf, coloursFor, DEFAULT_THEME, isThemeKey, layout, RED_THEME, shape, type AgColours, type Mode } from './tokens';
export { FONT, ROLES, textStyle, type TextRole } from './type';
export { ICONS, type IconName } from './icons';
export { PALETTES } from '@/lib/businessTheme';
