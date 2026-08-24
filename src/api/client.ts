import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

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
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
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
   * The annual ₹12 support fee has not been paid, so this action is refused. The server keys it
   * on `code`, not the sentence, because the sentence is user-facing copy and will change.
   */
  get isSupportRequired(): boolean {
    return this.status === 402 && this.code === 'support_required';
  }
}

export class ApiUnconfiguredError extends Error {
  constructor() {
    super('EXPO_PUBLIC_API_URL is not set — the app is running on seed content.');
    this.name = 'ApiUnconfiguredError';
  }
}

/** Requests that outlive this are treated as a dead server, not a slow one. */
const TIMEOUT_MS = 15_000;

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Attach the bearer token. Required by everything except public reads. */
  auth?: boolean;
  signal?: AbortSignal;
};

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!API_BASE) throw new ApiUnconfiguredError();

  const { method = 'GET', body, auth = false, signal } = options;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  // Own timeout, chained to any caller-supplied signal so a screen unmounting
  // still aborts the request.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw new ApiError(0, 'The server took too long to respond.');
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
    throw new ApiError(res.status, err?.detail || `Request failed (${res.status}).`, err?.code);
  }

  return parsed as T;
}

export const api = {
  get: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'PATCH', body }),
  delete: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'DELETE' }),
};
