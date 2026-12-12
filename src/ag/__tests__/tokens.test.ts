import { accentOf, coloursFor, DEFAULT_THEME, isThemeKey, RED_THEME, themeColoursFor } from '../tokens';
import { contrast } from '@/lib/businessTheme';

describe('design tokens (aangan.css, lib/theme.ts)', () => {
  it('defaults to Mitti, charcoal in light mode, its lighter earth in dark', () => {
    expect(DEFAULT_THEME).toBe('mitti');
    expect(coloursFor(undefined, 'light').r).toBe('#4A443C');
    expect(coloursFor('nonsense', 'light').r).toBe('#4A443C');
    expect(coloursFor('mitti', 'dark').r).toBe('#8A7342'); // its earth, a touch darker so white reads on it
  });

  it('keeps the red theme exactly as aangan.css sets it', () => {
    const light = coloursFor(RED_THEME, 'light');
    expect(light).toMatchObject({ r: '#E60000', rPress: '#B80000', rTint: '#FDF0F0', creme: '#FFF8EF', blush2: '#F9D9D5', warmline: '#F1E2D3', page: '#FFFFFF', inkStrong: '#111111' });
    const dark = coloursFor(RED_THEME, 'dark');
    // In dark mode only the brand colours are pinned; the surfaces are Sundargaan's Kalo charcoal.
    expect(dark).toMatchObject({ r: '#E60000', rTint: '#2A2421', creme: '#211E1B', page: '#1B1917', inkStrong: '#F7F2EA', fail: '#D92D20' });
  });

  it('derives the warm surfaces from the accent as varsFor does', () => {
    const t = themeColoursFor('#3F5A8A', false);
    expect(t.r).toBe('#3F5A8A');
    expect(t.rTint).not.toBe(t.r);
    // Surfaces lean toward white in light mode and toward the dark set in dark mode.
    expect(contrast(t.creme, '#FFFFFF')).toBeLessThan(1.1);
    expect(contrast(themeColoursFor('#3F5A8A', true).creme, '#000000')).toBeLessThan(1.5);
  });

  it('reads primary text on every palette in both modes', () => {
    for (const key of ['mitti', 'studio1947', 'rhodo', 'saipatri', 'turmeric', 'tea', 'indigo', '#FFE066']) {
      const light = coloursFor(key, 'light');
      expect(contrast(light.onR, light.r)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(light.r, light.page)).toBeGreaterThanOrEqual(4.5);
      const dark = coloursFor(key, 'dark');
      expect(contrast(dark.inkStrong, dark.page)).toBeGreaterThanOrEqual(7);
    }
    expect(isThemeKey('#947c47')).toBe(true);
    expect(accentOf('#947c47')).toBe('#947C47');
  });
});

describe('dark status tags', () => {
  it('lifts the website\'s dark tag colours to 4.5:1 and leaves readable ones alone', () => {
    const { readableOn } = require('@/lib/businessTheme');
    const dark = coloursFor(RED_THEME, 'dark');
    for (const [fg, bg] of [[dark.ok, dark.okBg], [dark.pending, dark.pendingBg], [dark.fail, dark.failBg], [dark.rPress, dark.rTint]]) {
      expect(contrast(readableOn(fg, bg), bg)).toBeGreaterThanOrEqual(4.5);
    }
    expect(readableOn('#15803D', '#E7F7EC')).toBe('#15803D');
  });
});
