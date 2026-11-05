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
export async function raw(method, path, { body, token, binary, contentType } = {}) {
  if (!BASE) throw e2eBaseError();
  const headers = { Accept: 'application/json' };
  if (binary) headers['Content-Type'] = contentType;
  else if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(BASE + path, {
    method,
    headers,
    body: binary ?? (body === undefined ? undefined : JSON.stringify(body)),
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
export async function signIn(phone, name, { attempts = 4, backoffMs = 21_000, referralCode } = {}) {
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
  const res = await call('POST', '/api/auth/otp/verify', {
    body: { phone, otp, name, ...(referralCode ? { referral_code: referralCode } : {}) },
  });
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
/** The smallest thing the video route accepts as MP4: a box typed "ftyp" at offset 4. */
export const TINY_MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypmp42'), Buffer.alloc(32)]);

export const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/** A run-unique suffix, so a rerun never collides with the last one's phones or dates. */
export function runId() {
  return String(Date.now()).slice(-7);
}

/**
 * Gets a registered host through admin approval: uploads every required KYC document, has an
 * admin approve each, and confirms the server now treats the host as verified.
 *
 * New hosts are not public until this happens, so any persona that publishes inventory for a
 * traveller to book has to run it. Returns false (and reports a skip) where it cannot run —
 * no object storage to upload to, or no `E2E_ADMIN_PASSWORD` for the admin login — so the caller
 * can stop rather than assert against a listing the server is rightly hiding.
 */
export async function approveHost(t, ctx, session, label) {
  if (!ctx.storage?.ok) {
    t.skip(`${label} admin approval — object storage is unavailable here`);
    return false;
  }
  if (!ctx.adminPassword) {
    t.skip(`${label} admin approval — set E2E_ADMIN_PASSWORD to run it`);
    return false;
  }

  // A host's documents only go for approval once the mandatory profile is filled in (the host's
  // name and photos of the place or car, or a priced service for a guide), as on the real app.
  const type = (await call('GET', '/api/providers/me', { token: session.token })).provider.business_type;
  const photos = (n) => Array.from({ length: n }, (_, i) => `https://example.com/e2e-photo-${i + 1}.jpg`);
  const mandatory =
    type === 'driver' ? { images: photos(6) }
    : ['homestay', 'cafe', 'shop'].includes(type) ? { host_name: 'E2E Host', images: photos(8) }
    : type === 'guide' ? { services: [{ name: 'Day hike', price: 1500, unit: 'day' }] }
    : null;
  if (mandatory) {
    const filled = await raw('PATCH', '/api/providers/me', { token: session.token, body: { profile: mandatory } });
    if (filled.status !== 200) {
      t.ok(`${label} can complete its profile`, false, `got ${filled.status} ${JSON.stringify(filled.body)}`);
      return false;
    }
  }

  const profile = await call('GET', '/api/providers/me/profile', { token: session.token });
  const required = profile.checklist.filter((c) => c.kind === 'kyc' && c.required);
  for (const item of required) {
    // Uploads are limited to 20 a minute per IP and four hosts share this run's, so a 429 is the
    // limiter doing its job: wait the window out rather than reporting it as a failure.
    let up;
    for (let attempt = 0; attempt < 4; attempt++) {
      up =
        item.media === 'video'
          ? await raw('POST', `/api/providers/me/kyc/video?doc_type=${item.key}`, {
              token: session.token,
              binary: TINY_MP4,
              contentType: 'video/mp4',
            })
          : await raw('POST', '/api/providers/me/kyc', {
              token: session.token,
              body: { doc_type: item.key, file: TINY_PNG, filename: `${item.key}.png` },
            });
      if (up.status !== 429) break;
      await wait(21_000);
    }
    if (up.status !== 200) {
      t.ok(`${label} can upload ${item.key}`, false, `got ${up.status} ${JSON.stringify(up.body)}`);
      return false;
    }
  }

  // A homestay is only verified once its pin is confirmed with a Google Maps link, and a café or
  // shop once its location has been captured live from the premises.
  const pin = profile.checklist.find((c) => c.kind === 'profile' && c.key === 'location');
  if (pin && (pin.action === 'maps_link' || pin.action === 'live_capture')) {
    const located =
      pin.action === 'live_capture'
        ? await raw('POST', '/api/providers/me/location/live', {
            token: session.token,
            body: { latitude: 27.036, longitude: 88.2627, accuracy: 12 },
          })
        : await raw('POST', '/api/providers/me/location/verify', {
            token: session.token,
            body: { maps_url: 'https://www.google.com/maps/place/Stay/@27.036,88.2627,17z/data=!3d27.036!4d88.2627' },
          });
    if (located.status !== 200) {
      t.ok(`${label} can verify its location`, false, `got ${located.status}`);
      return false;
    }
  }

  if (!ctx.adminToken) {
    const login = await call('POST', '/api/auth/admin/login', {
      body: { phone: 'admin', password: ctx.adminPassword },
    });
    ctx.adminToken = login.token;
  }
  const providerId = (await call('GET', '/api/providers/me', { token: session.token })).provider.id;
  const pending = await call('GET', '/api/admin/kyc?status=pending', { token: ctx.adminToken });
  const mine = pending.documents.filter((d) => d.provider_id === providerId);
  for (const doc of mine) {
    await call('POST', `/api/admin/kyc/${doc.id}/review`, {
      token: ctx.adminToken,
      body: { decision: 'approve' },
    });
  }

  const after = (await call('GET', '/api/providers/me', { token: session.token })).provider;
  t.eq(`${label} is verified once an admin approves every required document`, after.kyc_status, 'verified');
  t.eq(`${label} is no longer awaiting approval`, after.approval_pending, false);
  return after.approval_pending === false;
}

let priceList = null;
/** What the server charges for a payment flow, in paise (base + 18% GST + 2% platform fee), from
 *  its own price list, so these checks follow a price change instead of going stale. */
export async function expectedTotal(flow) {
  priceList ??= (await call('GET', '/api/payments/prices')).prices;
  return priceList?.[flow]?.total;
}
