import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import { API_BASE } from '@/api/client';

/**
 * The search log (server routes/searchEvents.ts), as the website's frontend/src/lib/searchLog.ts
 * sends it and the Privacy Policy describes it (1.5, 6): the words of a traveller's search once its
 * results have settled on screen, how many there were, and the result opened. Anonymous: a random
 * code for this app visit (kept in memory, gone when the app closes), never the account. Phone
 * numbers and email addresses are removed first.
 *
 * The website also passes the same events to Google Analytics; the app has none.
 */

/** How long results must stay on screen to count as the search (not a word on the way). */
export const SETTLE_MS = 1500;

/** Same rule as the server (lib/searchEvents.ts scrubQuery): no email addresses, no 5+ digit numbers. */
export function scrubQuery(q: string): string {
  return String(q || '')
    .replace(/[^\s@]+@[^\s@]+/g, ' ')
    .replace(/\+?\d(?:[\s.-]?\d){4,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

export type SearchLogInput = {
  q: string;
  type?: string | null;
  surface: 'category' | 'sheet';
  source: 'typed' | 'voice';
  results: number;
  fallback?: boolean;
};

/** One search per surface, kind and words (case aside) per visit. */
export function searchKey(input: Pick<SearchLogInput, 'surface' | 'type' | 'q'>): string {
  return `${input.surface}|${input.type || ''}|${scrubQuery(input.q).toLowerCase()}`;
}

/** The listing a path opens (/listing/<id>, /stay/<id>), or null. */
export function openedListingId(pathname: string | null | undefined): string | null {
  const m = /^\/(?:listing|stay)\/([^/?#]+)/.exec(pathname || '');
  return m ? decodeURIComponent(m[1]) : null;
}

/** The body the server takes: the cleaned words, this visit's code, the type only when there is one. */
export function searchEventBody(input: SearchLogInput, session: string): Record<string, unknown> {
  return { ...input, q: scrubQuery(input.q), session, type: input.type || undefined };
}

/* ---------- the visit and what it sent ---------- */

let visitCode = '';
/** This app visit's random code (the website's sessionStorage code: one per tab, here one per launch). */
export function visit(): string {
  if (!visitCode) {
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i += 1) visitCode += abc[Math.floor(Math.random() * abc.length)];
  }
  return visitCode;
}

/**
 * Sent without the sign-in token or any other header the app adds (plain fetch, not the API
 * client): the log is anonymous, so nothing about the account goes with it.
 */
async function post(path: string, body: unknown, method = 'POST'): Promise<{ id?: string } | null> {
  if (!API_BASE) throw new Error('offline');
  const res = await fetch(`${API_BASE}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.status === 204 ? null : res.json();
}

/** Searches already sent this visit, so coming back to a list does not count the same search again. */
const sentThisVisit = new Map<string, Promise<string | null>>();

async function send(input: SearchLogInput): Promise<string | null> {
  const q = scrubQuery(input.q);
  if (!q) return null;
  try {
    const data = await post('/search-events', searchEventBody(input, visit()));
    return data?.id || null;
  } catch {
    return null; // Never in the way of searching.
  }
}

function log(key: string, input: SearchLogInput): Promise<string | null> {
  let p = sentThisVisit.get(key);
  if (!p) {
    p = send(input);
    sentThisVisit.set(key, p);
  }
  return p;
}

/** Records that a result of the search under `key` was opened (only the first open counts, server-side). */
export function searchResultOpened(key: string, input: SearchLogInput, listingId: string, rank: number): void {
  void log(key, input).then((id) => {
    if (id) post(`/search-events/${id}/opened`, { session: visit(), listing_id: listingId, rank }, 'PATCH').catch(() => {});
  });
}

/**
 * Logs a search once its results have settled (`ready` true for the same words and counts for
 * SETTLE_MS), once per words per visit. A result of it being opened is recorded when the app moves
 * to that listing's page (/listing/<id> or /stay/<id>) while the search is on screen: the card's own
 * tap does the navigation, so the list never has to wrap it. Does nothing when `input` is null.
 *
 * `resultIds` are the results in the order shown (rank = place in that list, from 1).
 */
export function useSearchLog(input: SearchLogInput | null, ready: boolean, resultIds: string[]): void {
  const key = input ? searchKey(input) : '';
  const current = useRef<{ key: string; input: SearchLogInput; ids: string[] } | null>(null);
  current.current = input && ready ? { key, input, ids: resultIds } : null;

  useEffect(() => {
    if (!input || !ready || !scrubQuery(input.q)) return undefined;
    const snapshot = input;
    const timer = setTimeout(() => {
      void log(key, snapshot);
    }, SETTLE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, input?.results, input?.fallback, input?.source]);

  const pathname = usePathname();
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (pathname === lastPath.current) return;
    lastPath.current = pathname;
    const id = openedListingId(pathname);
    const at = current.current;
    if (!id || !at) return;
    const rank = at.ids.indexOf(id) + 1;
    if (rank > 0) searchResultOpened(at.key, at.input, id, rank);
  }, [pathname]);
}
