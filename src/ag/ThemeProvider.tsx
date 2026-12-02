/**
 * The app's colour and mode, as the website's lib/theme.ts: one picked colour (Mitti by default,
 * red or any palette, or the person's own "#RRGGBB") and light or dark, both remembered on the
 * device. Every primitive in src/ag reads `useAg()`, so changing either repaints the app at once.
 *
 * `AgScope` paints one part of a screen in another colour (a business's own on its public page and
 * dashboard), as the website's themeVars does on a wrapper; the person's mode is kept.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { coloursFor, DEFAULT_THEME, isThemeKey, layout, shadowsFor, shape, type AgColours, type Mode } from './tokens';

/** The website's localStorage keys, kept the same so the two read alike. */
const THEME_KEY = 'aangan-theme';
const MODE_KEY = 'aangan-mode';

export type Ag = {
  c: AgColours;
  mode: Mode;
  dark: boolean;
  shadow: { warm: string; lg: string };
  shape: typeof shape;
  layout: typeof layout;
};

type Controls = {
  /** The person's own colour key. */
  theme: string;
  mode: Mode;
  setTheme: (key: string) => void;
  setMode: (mode: Mode) => void;
  /** False until the saved choice is read, so the first frame does not flash the default. */
  ready: boolean;
};

const build = (key: string, mode: Mode): Ag => ({
  c: coloursFor(key, mode),
  mode,
  dark: mode === 'dark',
  shadow: shadowsFor(mode),
  shape,
  layout,
});

const AgContext = createContext<Ag>(build(DEFAULT_THEME, 'light'));
const ControlsContext = createContext<Controls | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState(DEFAULT_THEME);
  const [mode, setModeState] = useState<Mode>('light');
  const [ready, setReady] = useState(false);
  // Set once the person picks a colour or mode, so the saved values read later do not undo it.
  const picked = React.useRef({ theme: false, mode: false });

  useEffect(() => {
    let alive = true;
    AsyncStorage.multiGet([THEME_KEY, MODE_KEY])
      .then(([[, t], [, m]]) => {
        if (!alive) return;
        if (isThemeKey(t) && !picked.current.theme) setThemeState(t);
        if (m === 'dark' && !picked.current.mode) setModeState('dark');
      })
      .catch(() => {})
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  const setTheme = useCallback((key: string) => {
    if (!isThemeKey(key)) return;
    picked.current.theme = true;
    setThemeState(key);
    // The default is not stored, as on the website.
    void (key === DEFAULT_THEME ? AsyncStorage.removeItem(THEME_KEY) : AsyncStorage.setItem(THEME_KEY, key)).catch(() => {});
  }, []);

  const setMode = useCallback((m: Mode) => {
    picked.current.mode = true;
    setModeState(m);
    void (m === 'dark' ? AsyncStorage.setItem(MODE_KEY, 'dark') : AsyncStorage.removeItem(MODE_KEY)).catch(() => {});
  }, []);

  const ag = useMemo(() => build(theme, mode), [theme, mode]);
  const controls = useMemo(() => ({ theme, mode, setTheme, setMode, ready }), [theme, mode, setTheme, setMode, ready]);

  return (
    <ControlsContext.Provider value={controls}>
      <AgContext.Provider value={ag}>{children}</AgContext.Provider>
    </ControlsContext.Provider>
  );
}

/** The colours, shadows and shapes to draw with. */
export function useAg(): Ag {
  return useContext(AgContext);
}

/** The person's colour and mode, and the setters (Theme colour page, the header's sun/moon). */
export function useAgTheme(): Controls {
  const ctx = useContext(ControlsContext);
  if (!ctx) throw new Error('useAgTheme must be used inside <ThemeProvider>');
  return ctx;
}

/**
 * One part of a screen in another colour (a business's own, profile.theme). An empty or unknown
 * key leaves the person's own colour.
 */
export function AgScope({ themeKey, children }: { themeKey?: string | null; children: React.ReactNode }) {
  const outer = useAg();
  const ag = useMemo(() => (isThemeKey(themeKey) ? build(themeKey, outer.mode) : outer), [themeKey, outer]);
  return <AgContext.Provider value={ag}>{children}</AgContext.Provider>;
}

/**
 * Styles built from the theme, rebuilt only when it changes: `const s = useAgStyles(makeStyles)`.
 * `make` must be defined outside the component (an inline function rebuilds every render).
 */
export function useAgStyles<T>(make: (ag: Ag) => T): T {
  const ag = useAg();
  return useMemo(() => make(ag), [make, ag]);
}
