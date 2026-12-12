import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import type { Script } from '@/theme';

import { LANGUAGE_META, LANGUAGES, type Lang, type StringKey } from './strings';
import { loadScriptFonts } from './scriptFonts';
import { isLang, translate, type TVars } from './translate';

export { LANGUAGES, LANGUAGE_META, isLang };
export type { Lang, StringKey, TVars };

/**
 * Where the chosen language is kept on the phone. A new key on purpose: the old `aangan.lang`
 * may still hold a choice from the pickers removed in 2026, which nobody has seen since.
 */
const STORE_KEY = 'aangan.language';

type I18nValue = {
  lang: Lang;
  script: Script;
  /** Translate a key, substituting any `{name}` placeholders. Untranslated keys fall back to English. */
  t: (key: StringKey, vars?: TVars) => string;
  /** Switch the whole app's language and remember it on this phone. */
  setLang: (lang: Lang) => void;
  ready: boolean;
};

const I18nContext = createContext<I18nValue | null>(null);

/**
 * The app's language, as the website's (frontend/src/i18n.ts): English by default; Bengali, Hindi
 * or Nepali once picked on Account -> Language. The choice is kept on the phone and, when signed
 * in, on the account (users.language; LanguageSync.tsx), so it follows the person. The phone's
 * own language is not used: English stays the default unless the person picks another.
 */
export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(STORE_KEY)
      .then(async (saved) => {
        if (!live || !isLang(saved)) return;
        // A Hindi, Nepali or Bengali reader: their script's font first, so no text draws without it.
        await loadScriptFonts(LANGUAGE_META[saved].script);
        if (live) setLangState(saved);
      })
      .catch(() => {})
      .finally(() => {
        if (live) setReady(true);
      });
    return () => {
      live = false;
    };
  }, []);

  const setLang = useCallback((next: Lang) => {
    if (!isLang(next)) return;
    AsyncStorage.setItem(STORE_KEY, next).catch(() => {});
    // The new script's font is loaded before the switch, a moment on first use.
    void loadScriptFonts(LANGUAGE_META[next].script).then(() => setLangState(next));
  }, []);

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      script: LANGUAGE_META[lang].script,
      t: (key: StringKey, vars?: TVars) => translate(lang, key, vars),
      setLang,
      ready,
    }),
    [lang, setLang, ready]
  );

  // The saved choice is read before the first screen draws, so a Hindi reader does not see a
  // flash of English on every launch. AsyncStorage answers in milliseconds.
  if (!ready) return null;
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}

/** Shorthand for components that only need the translate function. */
export function useT() {
  return useI18n().t;
}
