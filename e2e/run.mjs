/**
 * The end-to-end runner.
 *
 *   E2E_BASE_URL=http://localhost:8000 npm run e2e
 *
 * Every persona runs in sequence against a real server and leaves real rows behind: the phone
 * numbers and dates are salted with a per-run id so a rerun never collides with the last one.
 * Point it at staging or a local stack, never at a production database.
 *
 * It needs a server in mock mode. `mock_otp` is what makes signing in unattended possible, and
 * `MOCK_PAYMENTS` is what lets the ₹1 pass, ₹1 registration and ₹999 renewal flows settle without the Razorpay sheet. Where
 * the gateway is live the affected personas report as skipped rather than failing, because
 * nothing is wrong — that path simply needs a human and a card.
 */

import { BASE, e2eBaseError, raw, runId } from './client.mjs';
import {
  accountLifecycle,
  boundaries,
  cafeOwner,
  driver,
  driverReceivesRide,
  homestayHost,
  hostReceivesBooking,
  otpDoor,
  shopOwner,
  traveller,
  referralVouchers,
  hostSignupPin,
} from './personas.mjs';

const C = process.stdout.isTTY
  ? { g: '\x1b[32m', r: '\x1b[31m', y: '\x1b[33m', d: '\x1b[2m', b: '\x1b[1m', x: '\x1b[0m' }
  : { g: '', r: '', y: '', d: '', b: '', x: '' };

const results = [];
let current = null;

/** The assertions a persona is handed. Failures are collected, never thrown — one broken step
 *  should not hide the twenty after it. */
const t = {
  ok(what, cond, detail = '') {
    record(Boolean(cond), what, detail);
  },
  eq(what, got, want) {
    record(got === want, what, got === want ? '' : `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  },
  skip(why) {
    results.push({ persona: current, what: why, state: 'skip' });
    console.log(`  ${C.y}~${C.x} ${C.d}${why}${C.x}`);
  },
  /**
   * A defect that is known, reproduced and not yet fixed.
   *
   * It reports and is listed in the summary, but does not fail the run — so this suite stays
   * usable as a gate in CI without the finding being quietly dropped. When the fix lands the
   * assertion passes and the marker is deleted.
   */
  known(what, cond, note) {
    const fixed = Boolean(cond);
    results.push({ persona: current, what, state: fixed ? 'pass' : 'known', detail: note });
    if (fixed) {
      console.log(`  ${C.g}✓${C.x} ${what} ${C.d}(known issue now fixed — drop the marker)${C.x}`);
    } else {
      console.log(`  ${C.y}!${C.x} ${what}  ${C.d}known: ${note}${C.x}`);
    }
  },
};

function record(pass, what, detail) {
  results.push({ persona: current, what, state: pass ? 'pass' : 'fail', detail });
  const mark = pass ? `${C.g}✓${C.x}` : `${C.r}✗${C.x}`;
  console.log(`  ${mark} ${what}${detail ? `  ${C.d}${detail}${C.x}` : ''}`);
}

async function persona(name, fn, ctx) {
  current = name;
  console.log(`\n${C.b}${name}${C.x}`);
  try {
    await fn(t, ctx);
  } catch (err) {
    record(false, 'persona ran to completion', err.message);
  }
}

(async () => {
  if (!BASE) {
    console.error(`\n${C.r}${e2eBaseError().message}${C.x}\n`);
    process.exit(2);
  }

  // This suite creates and deletes data. Keep the known public origins out of
  // reach even when somebody accidentally exports one into their shell.
  let target;
  try {
    target = new URL(BASE);
  } catch {
    console.error(`\n${C.r}E2E_BASE_URL must be a complete http(s) URL; received ${JSON.stringify(BASE)}.${C.x}\n`);
    process.exit(2);
  }
  const hostname = target.hostname.toLowerCase();
  if (!['http:', 'https:'].includes(target.protocol)) {
    console.error(`\n${C.r}E2E_BASE_URL must use http or https; received ${JSON.stringify(BASE)}.${C.x}\n`);
    process.exit(2);
  }
  if (
    hostname === 'aanganerp.in' ||
    hostname.endsWith('.aanganerp.in') ||
    hostname === 'onedarjeeling.duckdns.org'
  ) {
    console.error(`\n${C.r}Refusing to run destructive E2E against ${hostname}. Use a local mock backend.${C.x}\n`);
    process.exit(2);
  }

  const run = runId();
  const ctx = {
    run,
    seq: Number(run.slice(-3)),
    storage: { ok: true },
    // Needed to approve new hosts, who stay hidden from travellers until an admin verifies them.
    adminPassword: process.env.E2E_ADMIN_PASSWORD || '',
  };

  console.log(`\n${C.b}1 Darjeeling · end-to-end${C.x}`);
  console.log(`${C.d}${BASE} · run ${run}${C.x}`);

  // A degraded stack is not a dead one, and the difference matters: a backend with no object
  // storage answers 503 while every flow except the KYC upload works perfectly. Only a database
  // that is down is grounds for refusing to run at all.
  let health;
  try {
    health = await raw('GET', '/api/health');
  } catch (err) {
    console.error(
      `\n${C.r}Cannot reach ${BASE}/api/health — ${err.message}.${C.x}\n` +
        `${C.d}Start a mock-enabled backend and run: E2E_BASE_URL=http://localhost:8000 npm run e2e${C.x}\n`
    );
    process.exit(2);
  }
  const dbOk = health.body?.checks?.database?.ok;
  const storageOk = health.body?.checks?.storage?.ok;

  if (health.status !== 200 && health.status !== 503) {
    console.error(
      `\n${C.r}${BASE}/api/health answered ${health.status}; the E2E environment is unavailable.${C.x}\n` +
        `${C.d}Start a mock-enabled backend and run: E2E_BASE_URL=http://localhost:8000 npm run e2e${C.x}\n`
    );
    process.exit(2);
  }
  if (!dbOk) {
    console.error(`\n${C.r}The database is down (/api/health ${health.status}) — nothing here can run.${C.x}\n`);
    process.exit(2);
  }
  console.log(`${C.d}health: ${health.body?.status} · db ${dbOk} · storage ${storageOk}${C.x}`);
  if (storageOk === false) {
    console.log(`${C.y}Object storage is down here — the KYC upload will report as skipped.${C.x}`);
  }
  ctx.storage.ok = storageOk !== false;

  // Providers first: they create the inventory everything else depends on.
  await persona('Norbu · homestay host', homestayHost, ctx);
  await persona('Suraj · shared-jeep driver', driver, ctx);
  await persona('Dechen · café owner', cafeOwner, ctx);
  await persona('Pema · local shop owner', shopOwner, ctx);
  await persona('Aanya · first-time traveller', traveller, ctx);
  await persona('Norbu · receives the booking', hostReceivesBooking, ctx);
  await persona('Suraj · receives the ride', driverReceivesRide, ctx);
  await persona('Rhea · referral vouchers', referralVouchers, ctx);
  await persona('Tashi · host signup with a map pin', hostSignupPin, ctx);
  await persona('Riya · account lifecycle', accountLifecycle, ctx);
  await persona('Boundaries · authorisation and conflicts', boundaries, ctx);
  await persona('The OTP door', otpDoor, ctx);

  const pass = results.filter((r) => r.state === 'pass').length;
  const fail = results.filter((r) => r.state === 'fail');
  const skip = results.filter((r) => r.state === 'skip').length;
  const known = results.filter((r) => r.state === 'known');

  console.log(`\n${'─'.repeat(64)}`);
  if (fail.length) {
    console.log(`\n${C.r}${C.b}${fail.length} failed${C.x}`);
    for (const f of fail) console.log(`  ${C.r}✗${C.x} ${C.d}${f.persona}${C.x} — ${f.what}${f.detail ? `  ${f.detail}` : ''}`);
  }
  if (known.length) {
    console.log(`\n${C.y}${C.b}${known.length} known, unfixed${C.x}`);
    for (const k of known) {
      console.log(`  ${C.y}!${C.x} ${C.d}${k.persona}${C.x} — ${k.what}`);
      console.log(`    ${C.d}${k.detail}${C.x}`);
    }
  }
  console.log(
    `\n${pass} passed, ${fail.length} failed` +
      `${known.length ? `, ${known.length} known` : ''}${skip ? `, ${skip} skipped` : ''}` +
      `  ${C.d}(run ${run})${C.x}\n`
  );
  process.exit(fail.length ? 1 : 0);
})();
