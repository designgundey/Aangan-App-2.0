/**
 * A thin client over the endpoints `src/api/endpoints.ts` calls.
 *
 * Deliberately not the app's own module: this suite exists to check that the contract the app
 * depends on still holds, and importing the app's client would let a change to both sides pass
 * unnoticed. The paths and payload shapes here are copied from the screens, so when they drift
 * this file fails rather than the app failing in someone's hands.
 */

/**
 * E2E is destructive: it creates accounts, listings and bookings.  Make the
 * target explicit so a bare `npm run e2e` can never silently hit an old
 * staging server (or, worse, a production server).
 */
const configuredBase = process.env.E2E_BASE_URL?.trim();
export const BASE = configuredBase ? configuredBase.replace(/\/+$/, '') : null;

export function e2eBaseError() {
  return new Error(
    'E2E_BASE_URL is required. Start the mock backend and run: E2E_BASE_URL=http://localhost:8000 npm run e2e'
  );
}

/** Raised only when a call fails in a way no persona expects. Status assertions use `raw`. */
export class HttpError extends Error {
  constructor(status, body, path) {
    super(`${status} on ${path}: ${JSON.stringify(body)?.slice(0, 200)}`);
    this.status = status;
    this.body = body;
  }
}

/** Returns { status, body } and never throws on a non-2xx — gates are assertions, not failures. */
export async function raw(method, path, { body, token } = {}) {
  if (!BASE) throw e2eBaseError();
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });

  const text = await res.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { detail: text.slice(0, 200) };
    }
  }
  return { status: res.status, body: parsed };
}

/** For the happy path, where anything but 2xx means the run cannot continue. */
export async function call(method, path, opts = {}) {
  const { status, body } = await raw(method, path, opts);
  if (status < 200 || status >= 300) throw new HttpError(status, body, path);
  return body;
}

/* ── The flows the app performs, in the app's own order ───────────────────── */

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Sign in, backing off when the door says wait.
 *
 * `/otp/send` is rate limited twice over: five a minute per IP, and three a minute per phone.
 * Those are correct — they are what stops someone burning the SMS budget — but a suite that
 * signs in seven personas back to back comes from one IP and trips the first one. So this waits
 * the window out rather than reporting a limiter doing its job as a failure.
 */
export async function signIn(phone, name, { attempts = 4, backoffMs = 21_000 } = {}) {
  let sent;
  for (let i = 1; ; i += 1) {
    const res = await raw('POST', '/api/auth/otp/send', { body: { phone, channel: 'whatsapp' } });
    if (res.status === 200) {
      sent = res.body;
      break;
    }
    if (res.status !== 429 || i >= attempts) {
      throw new HttpError(res.status, res.body, '/api/auth/otp/send');
    }
    await wait(backoffMs);
  }

  // Mock mode hands back the code; a real provider does not, and this suite cannot run there.
  const otp = sent.mock_otp || '123456';
  const res = await call('POST', '/api/auth/otp/verify', { body: { phone, otp, name } });
  return { token: res.token, user: res.user, channel: sent.channel, mock: Boolean(sent.mock_otp) };
}

export const me = (token) => call('GET', '/api/auth/me', { token });

/**
 * A fixed-price flow, taken all the way to settled — the same three steps as
 * `payFixedFlow` in the app. Against a live gateway the middle step is the Razorpay sheet and
 * this cannot run unattended, which the caller is told via `mock`.
 */
export async function payFlow(token, flow, referenceId) {
  const order = await call('POST', '/api/payments/order', {
    token,
    body: { flow, reference_id: referenceId },
  });
  if (!order.mock) return { mock: false, amount: order.amount, settled: false };

  const done = await call('POST', '/api/payments/mock/complete', {
    token,
    body: { order_id: order.order.id, flow, reference_id: referenceId },
  });
  return { mock: true, amount: order.amount, settled: done.status === 'paid', status: done.status };
}

export const listings = (type, limit = 20) =>
  call('GET', `/api/listings?type=${encodeURIComponent(type)}&limit=${limit}`);

export const listing = (id) => call('GET', `/api/listings/${id}`);

/** A 1×1 PNG. Real magic bytes, because the KYC route checks them against the declared type. */
export const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/** A run-unique suffix, so a rerun never collides with the last one's phones or dates. */
export function runId() {
  return String(Date.now()).slice(-7);
}
