import { businessAccent, contrast, isThemeKey, PALETTES } from '../businessTheme';

describe('business colour (profile.theme)', () => {
  it('accepts the server\'s palette keys and a #RRGGBB colour, nothing else', () => {
    expect(PALETTES.map((p) => p.key)).toEqual([
      'mitti', 'studio1947', 'rhodo', 'terracotta', 'saipatri', 'dhendo', 'maya',
      'tea', 'turmeric', 'sandstone', 'indigo', 'monsoon', 'charcoal',
    ]);
    expect(isThemeKey('#947c47')).toBe(true);
    expect(isThemeKey('blue')).toBe(false);
    expect(businessAccent('')).toBeNull();
    expect(businessAccent(undefined)).toBeNull();
  });

  it('keeps a colour that already reads and darkens one that does not, to AA on white', () => {
    expect(businessAccent('indigo')).toBe('#3F5A8A');
    expect(businessAccent('mitti')).toBe('#856F40');
    for (const p of PALETTES) expect(contrast(businessAccent(p.key)!, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(businessAccent('#FFE066')!, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });
});
