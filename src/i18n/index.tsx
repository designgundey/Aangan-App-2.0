import React, { createContext, useContext, useMemo } from 'react';

import type { Script } from '@/theme';

import { LANGUAGE_META, LANGUAGES, STRINGS, type Lang, type StringKey } from './strings';

export { LANGUAGES, LANGUAGE_META };
export type { Lang, StringKey };

function rebrand(text: string): string {
  return text
    .replace(/1Darjeeling/gi, 'aangan')
    .replace(/1 Darjeeling/gi, 'aangan')
    .replace(/One Darjeeling/gi, 'aangan')
    .replace(/1darjeeling\.in/gi, 'aanganerp.in');
}

/** Values substituted into `{placeholder}` slots in a string. */
export type TVars = Record<string, string | number>;

type I18nValue = {
  lang: Lang;
  script: Script;
  /** Translate a key, substituting any `{name}` placeholders. */
  t: (key: StringKey, vars?: TVars) => string;
  ready: boolean;
};

function interpolate(template: string, vars?: TVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match
  );
}

const I18nContext = createContext<I18nValue | null>(null);

/**
 * aangan is English-only. The language used to be restored from AsyncStorage
 * (`aangan.lang`); that read is gone on purpose, so a device that once chose
 * Hindi does not stay in Hindi now that there is no picker to change it back.
 */
export function I18nProvider({ children }: { children: React.ReactNode }) {
  const value = useMemo<I18nValue>(() => {
    const lang: Lang = 'en';
    const table = STRINGS[lang];
    return {
      lang,
      script: LANGUAGE_META[lang].script,
      t: (key: StringKey, vars?: TVars) => rebrand(interpolate(table[key] ?? String(key), vars)),
      ready: true,
    };
  }, []);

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
