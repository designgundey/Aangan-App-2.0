/**
 * Matching an app string to the website's translations (used by scripts/sync-web-locales.js).
 *
 * An app English string is matched to a website English string only when the text is the same
 * once whitespace is collapsed and the placeholders are lined up: the app writes `{name}`, the
 * website (i18next) writes `{{name}}`, and the two sometimes name the same slot differently, so
 * placeholders are compared by position. The website's Bengali, Hindi or Nepali string for the
 * matched key is then copied, its placeholders renamed to the app's. Nothing is translated here:
 * a string with no identical English twin on the website stays untranslated and the app falls
 * back to English for it.
 */

/** The app's runtime rebrand (src/i18n/index.tsx), so "1 Darjeeling" on the website matches "aangan". */
function rebrand(text) {
  return text
    .replace(/1Darjeeling/gi, 'aangan')
    .replace(/1 Darjeeling/gi, 'aangan')
    .replace(/One Darjeeling/gi, 'aangan')
    .replace(/1darjeeling\.in/gi, 'aanganerp.in');
}

/** i18next `{{ name }}` -> `{name}`, the app's placeholder syntax. */
function fromI18next(text) {
  return text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, '{$1}');
}

/**
 * The comparable form of a string: brand, placeholders as `{}`, whitespace collapsed. Returns the
 * shape and the placeholder names in the order they appear.
 */
function shape(text) {
  const names = [];
  const s = rebrand(fromI18next(String(text)))
    .normalize('NFC')
    .replace(/\{([\w.-]+)\}/g, (_, name) => {
      names.push(name);
      return '{}';
    })
    .replace(/\s+/g, ' ')
    .trim();
  return { shape: s, names };
}

/** Every string leaf of a nested locale object, as [dotted.key, value]. */
function flatten(obj, prefix = '', out = []) {
  for (const [k, v] of Object.entries(obj || {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') flatten(v, key, out);
    else if (typeof v === 'string') out.push([key, v]);
  }
  return out;
}

/** Markup i18next's <Trans> fills in (`<1>…</1>`, `<b>`): the app has nothing to put there. */
const HAS_TAGS = /<\/?\w+\s*\/?>/;

/**
 * Rewrites one website translation for the app: `{{webName}}` -> `{appName}` by position in the
 * English pair. Null when the translation uses a slot the English string does not have, or
 * carries markup the English string did not.
 */
function adaptTranslation(translated, webNames, appNames, webEn) {
  if (HAS_TAGS.test(translated) && !HAS_TAGS.test(webEn)) return null;
  const rename = new Map(webNames.map((n, i) => [n, appNames[i]]));
  let ok = true;
  const out = fromI18next(translated).replace(/\{([\w.-]+)\}/g, (m, name) => {
    if (!rename.has(name)) {
      ok = false;
      return m;
    }
    return `{${rename.get(name)}}`;
  });
  return ok ? out : null;
}

/**
 * Builds one language's table for the app.
 *
 * @param appEn  the app's English table, key -> string
 * @param webEn  the website's en.json (nested)
 * @param webLang the website's bn/hi/ne json (nested)
 * @returns { table: {appKey: translation}, matched: number, total: number }
 */
function buildTable(appEn, webEn, webLang) {
  const langFlat = new Map(flatten(webLang));
  // English shape -> candidate translations, in website file order.
  const byShape = new Map();
  for (const [key, en] of flatten(webEn)) {
    const tr = langFlat.get(key);
    if (typeof tr !== 'string' || !tr.trim()) continue;
    const { shape: s, names } = shape(en);
    if (!s) continue;
    // A string left in English in the other locale is not a translation.
    if (shape(tr).shape === s) continue;
    if (!byShape.has(s)) byShape.set(s, []);
    byShape.get(s).push({ names, tr, en });
  }

  const table = {};
  let matched = 0;
  const keys = Object.keys(appEn);
  for (const key of keys) {
    const { shape: s, names: appNames } = shape(appEn[key]);
    const cands = byShape.get(s);
    if (!cands) continue;
    // The same English can be translated differently in two places: take the most common
    // rendering (the first, on a tie).
    const counts = new Map();
    for (const c of cands) {
      if (c.names.length !== appNames.length) continue;
      const out = adaptTranslation(c.tr, c.names, appNames, c.en);
      if (out == null) continue;
      const text = out.trim();
      counts.set(text, (counts.get(text) || 0) + 1);
    }
    let best = null;
    let bestN = 0;
    for (const [text, n] of counts) {
      if (n > bestN) {
        best = text;
        bestN = n;
      }
    }
    if (best != null) {
      table[key] = best;
      matched += 1;
    }
  }
  return { table, matched, total: keys.length };
}

module.exports = { rebrand, fromI18next, shape, flatten, adaptTranslation, buildTable };
