import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import type { Script } from '@/theme';

import { LANGUAGE_META, LANGUAGES, STRINGS, type Lang, type StringKey } from './strings';

export { LANGUAGES, LANGUAGE_META };
export type { Lang, StringKey };

const STORAGE_KEY = 'aangan.lang';

function rebrand(text: string): string {
  return text
    .replace(/1Darjeeling/gi, 'aangan')
    .replace(/1 Darjeeling/gi, 'aangan')
    .replace(/One Darjeeling/gi, 'aangan')
    .replace(/1darjeeling\.in/gi, 'aangan.in');
}

/** Values substituted into `{placeholder}` slots in a string. */
export type TVars = Record<string, string | number>;

type I18nValue = {
  lang: Lang;
  script: Script;
  /**
   * Translate a key, substituting any `{name}` placeholders. Falls back to
   * English if a language is missing the string.
   */
  t: (key: StringKey, vars?: TVars) => string;
  setLang: (lang: Lang) => void;
  ready: boolean;
};

function interpolate(template: string, vars?: TVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match
  );
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (cancelled) return;
        if (saved && (LANGUAGES as readonly string[]).includes(saved)) {
          setLangState(saved as Lang);
        }
      })
      .catch(() => {
        /* first run — default to English */
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  const value = useMemo<I18nValue>(() => {
    const table = STRINGS[lang] ?? STRINGS.en;
    return {
      lang,
      script: LANGUAGE_META[lang].script,
      t: (key: StringKey, vars?: TVars) =>
        rebrand(interpolate(table[key] ?? STRINGS.en[key] ?? String(key), vars)),
      setLang,
      ready,
    };
  }, [lang, setLang, ready]);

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
