# End-to-end suite

Runs the whole product against a live server, one persona at a time.

```sh
E2E_BASE_URL=http://localhost:8000 npm run e2e
```

Exits non-zero if anything fails, so it works as a CI gate.

New hosts are not public until an admin verifies their KYC, so the host personas approve themselves
through the admin API. Give the run the admin password of the stack under test:

```sh
E2E_ADMIN_PASSWORD=... E2E_BASE_URL=http://localhost:8000 npm run e2e
```

Without it, or without object storage to upload documents to, that step reports as **skipped** and
the personas that need a public listing stop there.

## What it covers

The order is the point. The providers run first and publish the inventory; the traveller then
books against what they published. That is the only way to prove the introduction can actually
be made, because a listing's `provider_phone` comes from the provider's own onboarding.

| Persona | Covers |
| --- | --- |
| **Norbu** · homestay host | Signs up, onboards, is refused a listing before the ₹1 registration settles, pays, lists, is refused an admin-only tourist spot, works the KYC checklist, is refused a document his business type never asks for |
| **Suraj** · shared-jeep driver | Onboards as a driver, appears in the public driver category, publishes a reachable number, gets the driver KYC matrix (Aadhaar, licence, RC, plate photo; PUC and insurance optional) rather than the homestay one, then receives and accepts a traveller's ride request |
| **Dechen** · café / restaurant owner | Onboards as a café — a listing type that is never booked, only contacted — gets the FSSAI matrix, and appears in the public café category |
| **Pema** · shop owner | Onboards, pays, publishes a local-shop listing with a reachable number, receives a KYC checklist, and appears in the public shop category |
| **Aanya** · first-time traveller | Browses signed out, is refused a booking without an account, signs in, is refused booking *and* saving *and* reviewing without the ₹1 pass, buys it, reads the host's number off the listing, books, checks out (bookings are free) and sees it confirmed, saves, reviews |
| **Norbu** · receives the booking | The booking reaches the host's inbox with the guest's name, number and note; the host accepts |
| **Riya** · account lifecycle | Cancels her own booking, the nights go back on the market, renames herself, cannot change her own phone or promote herself to admin, deletes her account, and her session and bookings die with it |
| **Boundaries** | One traveller cannot cancel another's booking; the same nights cannot be double-booked; missing and forged tokens; a rating outside 1–5; an unknown listing |
| **The OTP door** | A code can be requested, a burst for one number is rate limited, a wrong code signs nobody in |

Drivers are checked in the public driver category too. The traveller flow asserts that cafés and
shops remain contact-only and cannot be booked like rooms or rides.

The host flow also guards business-profile editing: changing a host's business name, public
contact number and UPI must persist, and the updated phone must appear on the public listing.
The account lifecycle covers profile-photo upload and saving the resulting URL. Both upload
checks report as skipped when object storage is unavailable.

## What it needs

A server in **mock mode**. `mock_otp` is what lets it sign in unattended; `MOCK_PAYMENTS` is what
lets the ₹1 pass, ₹1 host registration and ₹999 renewal flows settle without the Razorpay sheet. Where the gateway is live the
affected personas report as **skipped**, not failed — that path needs a person and a card.

Point it at a local mock stack. **Never at production**: every persona leaves real rows behind.
The runner requires `E2E_BASE_URL` and refuses the known public origins. Phone numbers and dates
are salted with a per-run id, so reruns never collide.

`/otp/send` is rate limited five a minute per IP and three a minute per phone. The suite signs in
seven personas from one IP, so `signIn` backs off and waits the window out rather than reporting
a limiter doing its job as a failure. That is most of the run's wall-clock time.

## Environments

The suite adapts rather than failing on an environment gap:

- **No object storage** (a local stack without MinIO) — `/api/health` answers 503 with the
  database still green. The KYC upload reports as **skipped**; everything else runs.
- **A live payment gateway** — the ₹1 pass, ₹1 registration and ₹999 renewal flows need the Razorpay sheet, so the personas
  that depend on them report as **skipped**.
- **A database that is down** is the only thing that stops the run outright.

## History

`/otp/send` used to check that `phone` was present and never that it was a phone number: an
arbitrary string was reserved against the daily OTP budget and handed to the messaging provider,
and in mock mode the universal code then verified it, leaving an account whose identity was
`not-a-number`. The per-phone rate limit and the ten-a-day budget both keyed on that raw string,
so a different spelling reset them.

This suite found it, and it is fixed in `backend/src/lib/phone.ts`
(`fix/otp-phone-validation`). The OTP-door persona now asserts the correct behaviour directly —
a server predating that fix will fail there.
