import { LANGUAGES, STRINGS, type Lang, type StringKey } from './strings';

/** Values substituted into `{placeholder}` slots in a string. */
export type TVars = Record<string, string | number>;

/** The website's brand rewrite (frontend/src/i18n.ts postProcessor), applied to every string. */
export function rebrand(text: string): string {
  return text
    .replace(/1Darjeeling/gi, 'aangan')
    .replace(/1 Darjeeling/gi, 'aangan')
    .replace(/One Darjeeling/gi, 'aangan')
    .replace(/1darjeeling\.in/gi, 'aanganerp.in');
}

function interpolate(template: string, vars?: TVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match
  );
}

export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANGUAGES as readonly string[]).includes(v);

/**
 * One string in `lang`: its own translation when there is one, else the English (the website's
 * `fallbackLng: 'en'`), else the key itself.
 */
export function translate(lang: Lang, key: StringKey, vars?: TVars): string {
  const own = lang === 'en' ? undefined : STRINGS[lang][key];
  return rebrand(interpolate(own ?? STRINGS.en[key] ?? String(key), vars));
}
