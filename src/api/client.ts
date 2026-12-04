import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { currentAttribution } from '@/lib/attribution';

import type { ErrorDTO } from './types';

/**
 * HTTP client for the 1 Darjeeling backend.
 *
 * The base URL comes from `EXPO_PUBLIC_API_URL` so the same build can point at
 * a local server, a staging box or production without a code change. When it is
 * unset the app runs on its bundled seed content instead of failing to start —
 * `isApiEnabled()` is what every caller checks.
 */

const RAW_BASE = process.env.EXPO_PUBLIC_API_URL?.trim();

/** Base URL with any trailing slash removed, or null when unconfigured. */
export const API_BASE: string | null = RAW_BASE ? RAW_BASE.replace(/\/+$/, '') : null;

export function isApiEnabled(): boolean {
  return API_BASE !== null;
}

const TOKEN_KEY = '1d.auth.token';

let tokenCache: string | null = null;
let tokenLoaded = false;

export async function getToken(): Promise<string | null> {
  if (tokenLoaded) return tokenCache;
  try {
    // Keychain (iOS) / Keystore (Android) keeps a bearer token out of the
    // app's ordinary async-storage database. SecureStore has no web backend,
    // so the browser uses the existing storage fallback.
    tokenCache =
      Platform.OS === 'web'
        ? await AsyncStorage.getItem(TOKEN_KEY)
        : await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    tokenCache = null;
  }
  tokenLoaded = true;
  return tokenCache;
}

export async function setToken(token: string | null): Promise<void> {
  tokenCache = token;
  tokenLoaded = true;
  try {
    if (Platform.OS === 'web') {
      if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
      else await AsyncStorage.removeItem(TOKEN_KEY);
    } else if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
  } catch {
    /* a device that can't persist the token still works for this session */
  }
}

/** An HTTP failure carrying the backend's own `detail` message and, where sent, its `code`. */
export class ApiError extends Error {
  readonly status: number;
  /** Machine-readable reason, when the route sends one. Prefer this over matching `message`. */
  readonly code?: string;
  /** The whole error body, for routes that send more than `detail` (e.g. a host page's real `path`). */
  readonly body?: unknown;
  constructor(status: number, message: string, code?: string, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
  /** The caller's session is gone — sign them out rather than retrying. */
  get isAuth(): boolean {
    return this.status === 401 || this.status === 403;
  }
  /** Those dates just went to someone else (bookings return 409). */
  get isConflict(): boolean {
    return this.status === 409;
  }
  /**
   * The ₹1 aangan pass has not been paid, so this action is refused. The server keys it
   * on `code`, not the sentence, because the sentence is user-facing copy and will change.
   */
  get isSupportRequired(): boolean {
    return this.status === 402 && this.code === 'support_required';
  }
  /** No aangan pass: this booking confirms with the ₹1 fee (or the pass), not for free. */
  get isFeeRequired(): boolean {
    return this.status === 402 && this.code === 'fee_required';
  }
  /** The host has not accepted this request yet, so it cannot be confirmed (board approval). */
  get isAwaitingHost(): boolean {
    return this.status === 409 && this.code === 'awaiting_host';
  }
}

/**
 * Told when the server rejects the stored session.
 *
 * A callback rather than an event emitter: there is exactly one listener — the store, which tears
 * the session down — and wiring an emitter for one subscriber is more machinery than the job
 * needs. Registered by `StoreProvider` on mount.
 */
let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

export class ApiUnconfiguredError extends Error {
  constructor() {
    super('EXPO_PUBLIC_API_URL is not set — the app is running on seed content.');
    this.name = 'ApiUnconfiguredError';
  }
}

/** Requests that outlive this are treated as a dead server, not a slow one. */
const TIMEOUT_MS = 15_000;

/**
 * Uploads get their own, much longer budget.
 *
 * Both upload routes take the file as a `data:` URL inside a JSON body, and base64 adds a third
 * to it — so the server's 5 MB cap is about 6.7 MB on the wire. On a hill-town connection at
 * 1 Mbps that is a minute, and the fifteen-second budget above aborted every one of them with
 * "the server took too long", on the single flow that gates a provider's ability to earn. Worse,
 * the upload had often succeeded: the provider re-scanned a perfectly good document and sent it
 * again.
 */
const UPLOAD_TIMEOUT_MS = 180_000;

/**
 * A raw video is up to 25 MB, which is 200 seconds at 1 Mbps — past the budget above, so a
 * slow-connection driver's upload was aborted while it was still progressing.
 */
const VIDEO_TIMEOUT_MS = 600_000;

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Attach the bearer token. Required by everything except public reads. */
  auth?: boolean;
  signal?: AbortSignal;
  /** Sending a file. Uses the upload timeout instead of the ordinary one. */
  upload?: boolean;
  /**
   * A binary body sent as-is instead of JSON — a video, which base64 would swell by a third and
   * force the phone to hold twice. `body` is ignored when this is set.
   */
  raw?: { body: Blob; contentType: string; headers?: Record<string, string> };
};

/**
 * The side the person is on, sent with every request so the server can keep Business and
 * Traveller apart (it refuses bookings and saves from the business side). The store keeps it
 * current; it starts on the traveller side.
 */
let requestSide: 'traveller' | 'business' = 'traveller';
export function setRequestSide(side: 'traveller' | 'business'): void {
  requestSide = side;
}
/** The side requests go out as, for the few calls made outside `request` (upload progress, file reads). */
export function getRequestSide(): 'traveller' | 'business' {
  return requestSide;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!API_BASE) throw new ApiUnconfiguredError();

  const { method = 'GET', body, auth = false, signal, upload = false, raw } = options;

  const headers: Record<string, string> = { Accept: 'application/json', 'X-Aangan-Mode': requestSide };
  if (raw) {
    headers['Content-Type'] = raw.contentType;
    Object.assign(headers, raw.headers);
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  // The campaign that brought this person (lib/attribution.ts), as the website sends it on every call.
  const campaign = await currentAttribution();
  if (campaign) headers['X-Aangan-Attribution'] = JSON.stringify(campaign);

  // Own timeout, chained to any caller-supplied signal so a screen unmounting
  // still aborts the request.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), raw ? VIDEO_TIMEOUT_MS : upload ? UPLOAD_TIMEOUT_MS : TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: raw ? raw.body : body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw new ApiError(
        0,
        upload
          ? 'The upload timed out. It may still have gone through — check before sending it again.'
          : 'The server took too long to respond.'
      );
    }
    throw new ApiError(0, 'Could not reach the server. Check your connection.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      // A proxy or crash page can return HTML on an API path; treat it as an
      // error rather than letting the caller destructure undefined.
      if (!res.ok) throw new ApiError(res.status, `Server error (${res.status}).`);
      throw new ApiError(res.status, 'The server returned a response we could not read.');
    }
  }

  if (!res.ok) {
    const err = parsed as ErrorDTO | null;

    // A token the server no longer accepts is dead, and keeping it means every later write fails
    // the same way. Only `restoreSession` used to notice, and only at launch — so a session that
    // expired mid-use left the app looking signed in with nothing working until it was killed and
    // reopened. Clearing it here lets the store react once, everywhere.
    if (res.status === 401 && auth) {
      await setToken(null);
      onUnauthorized?.();
    }

    throw new ApiError(res.status, err?.detail || `Request failed (${res.status}).`, err?.code, err);
  }

  return parsed as T;
}

export const api = {
  get: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'POST', body }),
  /** POST carrying a file. Same shape, the upload timeout. */
  upload: <T>(path: string, body: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'POST', body, upload: true }),
  /** POST of a binary file as the raw body. Same shape, the upload timeout. */
  uploadRaw: <T>(path: string, raw: NonNullable<RequestOptions['raw']>, opts?: Omit<RequestOptions, 'method' | 'body' | 'raw'>) =>
    request<T>(path, { ...opts, method: 'POST', raw, upload: true }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'PATCH', body }),
  delete: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'DELETE' }),
};
