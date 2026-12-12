/**
 * Every button style reads in light and dark mode, in every theme colour (docs/BUTTONS.md).
 * The label must reach 4.5:1 against its own fill (WCAG AA for text); a button with no fill of its own
 * (text, outline) is judged against the page it sits on. A filled button must also stand out from
 * the page: its fill 3:1 against the page, or a visible edge (the gray and tinted styles rely on
 * their label, so they are checked for the label only, as iOS does).
 */
import { contrast, PALETTES } from '@/lib/businessTheme';

import { coloursFor, type Mode } from '../tokens';

type Look = { bg: string | null; fg: string };

/** The same looks as Button in primitives.tsx (null: no fill, it shows the page). */
function looks(c: ReturnType<typeof coloursFor>, dark: boolean): Record<string, Look> {
  return {
    primary: { bg: c.r, fg: c.onR },
    tonal: { bg: c.rTint, fg: c.rInk },
    std: { bg: c.soft, fg: c.inkStrong },
    text: { bg: null, fg: c.rInk },
    stop: { bg: c.failBg, fg: dark ? c.failLine : c.fail },
    inverse: { bg: '#FFFFFF', fg: c.r },
    outline: { bg: null, fg: c.rInk },
  };
}

const modes: Mode[] = ['light', 'dark'];

describe('button contrast, every theme, both modes', () => {
  for (const p of PALETTES) {
    for (const mode of modes) {
      const c = coloursFor(p.key, mode);
      for (const [variant, look] of Object.entries(looks(c, mode === 'dark'))) {
        it(`${p.key} ${mode} ${variant}: the label reads`, () => {
          const bg = look.bg ?? c.page;
          expect(contrast(look.fg, bg)).toBeGreaterThanOrEqual(4.5);
        });
      }
      it(`${p.key} ${mode} primary: the fill stands out from the page`, () => {
        expect(contrast(c.r, c.page)).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
