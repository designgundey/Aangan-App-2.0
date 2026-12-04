import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Where a person came from (the website's frontend/src/lib/attribution.ts, commit 765cd3c): the
 * utm_* tags and fbclid of the link that opened the app, sent on every API call as the
 * X-Aangan-Attribution header (api/client.ts) so the server can credit a sign-up or booking to its
 * campaign (backend lib/attribution.ts).
 *
 * The same rule as the website: the first campaign wins and is kept on this device with no expiry
 * (the website keeps it in localStorage under the same key). Until one is saved, the tags of the
 * link that opened the app are used. The app reads its opening link (expo-linking's initial URL)
 * and any link that opens it later while it runs.
 *
 * Android's Play install referrer (a campaign carried through the store install) is not read: it
 * needs a native library the app does not have.
 */

export type Attribution = Partial<Record<'utm_source' | 'utm_medium' | 'utm_campaign' | 'utm_term' | 'utm_content' | 'fbclid', string>>;

export const ATTRIBUTION_KEY = 'aangan:first-attribution';
const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid'] as const;

function clean(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim().slice(0, 160);
  return trimmed || undefined;
}

/** The campaign tags in a link (https://…?utm_source=…, aangan://…?utm_source=…), or null. */
export function parseAttribution(url: string | null | undefined): Attribution | null {
  if (!url) return null;
  const at = url.indexOf('?');
  if (at < 0) return null;
  const query = url.slice(at + 1).split('#')[0];
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(query);
  } catch {
    return null;
  }
  const out: Attribution = {};
  for (const key of KEYS) {
    let raw: string | null = params.get(key);
    // A link that went through a store or a redirect can arrive with its values encoded twice.
    try {
      if (raw && /%[0-9A-Fa-f]{2}/.test(raw)) raw = decodeURIComponent(raw);
    } catch {
      /* keep it as it came */
    }
    const value = clean(raw);
    if (value) out[key] = value;
  }
  return Object.keys(out).length ? out : null;
}

/** The website's rule: a saved first campaign wins; otherwise the link's own tags (and those get saved). */
export function pickAttribution(saved: Attribution | null, fromUrl: Attribution | null): { use: Attribution | null; save: boolean } {
  if (saved && Object.keys(saved).length) return { use: saved, save: false };
  if (fromUrl && Object.keys(fromUrl).length) return { use: fromUrl, save: true };
  return { use: null, save: false };
}

/* ---------- the device's copy ---------- */

let saved: Attribution | null = null;
let fromUrl: Attribution | null = null;
let ready: Promise<void> | null = null;

/** A link the app was opened with (or one that opened it while running). */
export function noteOpenedUrl(url: string | null | undefined): void {
  const tags = parseAttribution(url);
  if (!tags) return;
  fromUrl = tags;
  const { save } = pickAttribution(saved, tags);
  if (save) {
    saved = tags;
    AsyncStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(tags)).catch(() => {});
  }
}

function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    p.then((v) => resolve(v), () => resolve(fallback)).finally(() => clearTimeout(timer));
  });
}

async function load(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(ATTRIBUTION_KEY);
    const parsed = raw ? (JSON.parse(raw) as Attribution | null) : null;
    if (parsed && typeof parsed === 'object' && Object.keys(parsed).length) saved = parsed;
  } catch {
    /* storage unreadable: the link's own tags still go */
  }
  try {
    // Loaded here, not at the top: the API client is imported by tests and tools with no native side.
    const Linking = await import('expo-linking');
    // Never let a slow answer hold up the first request.
    noteOpenedUrl(await withTimeout(Linking.getInitialURL(), 1500, null));
    Linking.addEventListener('url', ({ url }) => noteOpenedUrl(url));
  } catch {
    /* no linking on this platform */
  }
}

/** The campaign to send with a request, or null. Reads the device's copy and the opening link once. */
export async function currentAttribution(): Promise<Attribution | null> {
  ready ??= load();
  await ready;
  return pickAttribution(saved, fromUrl).use;
}
