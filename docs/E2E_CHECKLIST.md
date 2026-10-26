# End-to-end checklist — live walkthrough

We run this together, top to bottom. Mark each row `[x]` pass, `[!]` fail (note the ID and what you
saw), `[-]` not applicable. A fail in phases 1–6 blocks release.

Replaces the "mock backend only" assumptions in `END_TO_END_TEST_MATRIX.md` for the live go-live:
production now runs **real Razorpay** (`MOCK_PAYMENTS=false`). The automated persona suite
(`npm run e2e`) must NOT be pointed at production.

| Field | Value |
|---|---|
| Date / tester | |
| App build (commit) | |
| Device + Android version | |
| API | `https://aanganerp.in` |
| Backend image / commit | |

Test accounts: use two real phone numbers you control — **T** (tourist) and **H** (host). Real money:
₹1 pass, ₹1 host first year (refund both in the dashboard afterwards).

---

## Phase 0 — Pre-flight

- [ ] 0.1 Backend commit `4bea716` (atomic settlement) is pushed and deployed; `docker logs 1darjeeling_in_backend` shows no `[config]` error beyond the known NOTIFY/SMTP/Sentry warnings.
- [ ] 0.2 `curl -i https://aanganerp.in/api/health` → 200, database + storage ok.
- [ ] 0.3 `curl -X POST https://aanganerp.in/api/payments/webhook -d '{}'` → `Missing X-Razorpay-Signature header` (not 503).
- [ ] 0.4 Razorpay dashboard: Live mode, webhook has `payment.captured` + `order.paid` enabled.
- [ ] 0.5 `npm run typecheck` and `npm test` pass on the commit being tested.
- [ ] 0.6 Release APK built with `npm run build:apk -- -ApiUrl https://aanganerp.in`, installed fresh (uninstall old build first).
- [ ] 0.7 Second terminal open: `docker logs -f 1darjeeling_in_backend --tail 0` (watch it during every phase).

## Phase 1 — Launch and sign-in (device T)

- [ ] 1.1 Cold launch: splash → language → onboarding, no white flash, no layout jump.
- [ ] 1.2 Enter a phone number, request OTP: code arrives (WhatsApp/SMS) within ~30 s.
- [ ] 1.3 Wrong OTP → clear error, stays on screen, can retry.
- [ ] 1.4 Request OTP repeatedly → rate-limit message, not a crash.
- [ ] 1.5 Correct OTP → signed in, interests screen, picks persist after force-close + reopen.
- [ ] 1.6 Sign out → back to signed-out state; token gone (relaunch stays signed out).

## Phase 2 — Browse (signed out, then T)

- [ ] 2.1 Home feed loads with images (no broken/blank photos); pull-to-refresh works.
- [ ] 2.2 Interests change the order of the feed.
- [ ] 2.3 Each category (stay, driver, café, shop, spots, events) opens and paginates; filters work and clearing them restores the list.
- [ ] 2.4 Search returns relevant results; empty search shows an explanation, not a blank page.
- [ ] 2.5 Listing detail per type shows the right CTA: Book (stay/driver), Contact (café/shop/event), explore-only (editorial).
- [ ] 2.6 Call / WhatsApp / Directions open the right handler; a listing with no phone explains why.
- [ ] 2.7 Signed out: tapping Book/Save prompts sign-in, then returns to the same listing.

## Phase 3 — Tourist pass, real payment (T)

- [ ] 3.1 Trying to book/save/review without the pass → pass screen (402 gate), no crash.
- [ ] 3.2 Pass screen shows ₹1, "lifetime". Tap Buy → Razorpay sheet opens showing **₹1** and "aangan pass · lifetime".
- [ ] 3.3 Dismiss the sheet → no error toast, no false success, state unchanged.
- [ ] 3.4 Buy again and pay (₹1 UPI/card) → success, pass active immediately; account shows pass.
- [ ] 3.5 Logs: `[webhook] … order=… flow=platform_support settled` or `already settled`; dashboard shows payment captured, webhook delivery 200.
- [ ] 3.6 Reopen app: pass persists. Buying again is refused/hidden.
- [ ] 3.7 Airplane-mode **after** the sheet succeeds but before the confirm (B3): app shows no "failed, pay again" message; pass appears after reconnect.

## Phase 4 — Host onboarding and plan, real payment (device H)

- [ ] 4.1 Sign up as H, choose Host → pick a business type.
- [ ] 4.2 Setup (step 2): tap Continue empty → red toast listing what is missing; fields highlight; filling them clears the highlight.
- [ ] 4.3 Add a photo (upload progress, then preview). Bad/oversized image → readable error.
- [ ] 4.4 Plan screen shows the first-year price you expect (₹1) and renewal (₹999).
- [ ] 4.5 Pay → sheet shows the same amount; pay → lands on the host dashboard.
- [ ] 4.6 Exactly **one** listing exists, **with** the photo (B2). No photo-less twin.
- [ ] 4.7 Logs show `flow=provider_registration settled` once; no second order.
- [ ] 4.8 Host is `active`; account shows plan expiry ≈ 1 year ahead.
- [ ] 4.9 Try to register/pay again → "already registered, renew instead", no charge.
- [ ] 4.10 KYC: required documents differ per business type; upload, replace, remove each.
- [ ] 4.11 Listing is **not public until admin verifies KYC** (check as T). Admin approves → appears in the right category.

## Phase 5 — Bookings (T books H's listing; bookings are free)

- [ ] 5.1 Stay: pick dates + guests, availability shown, request → "request sent" screen.
- [ ] 5.2 H sees the request in bookings inbox with guest name, phone, note.
- [ ] 5.3 H accepts → T sees accepted → T confirms (checkout) → confirmed screen.
- [ ] 5.4 Same dates by a second traveller → clear conflict message.
- [ ] 5.5 T cancels → dates reopen; Trips updates; H is told.
- [ ] 5.6 Double-tap Accept/Decline/Confirm → one request only, progress visible.
- [ ] 5.7 Driver listing: no dates/rooms UI; passengers + pickup note appear for the driver.
- [ ] 5.8 Café/shop cannot be "booked"; only contact.
- [ ] 5.9 Notifications: new request/accept/confirm each produce an in-app notification; read / mark-all-read works; no crash with permission denied.
- [ ] 5.10 Known gap: `NOTIFY_BOOKINGS=false` → no WhatsApp/SMS to guest/host. Decide: enable before launch (Y/N).

## Phase 6 — Host operations (H)

- [ ] 6.1 Add listing → validates, uploads image with progress, appears in My listings.
- [ ] 6.2 Edit title/price/photo/description → persists after reload and publicly.
- [ ] 6.3 Delete listing → confirmation, then gone (toast confirms).
- [ ] 6.4 Edit profile: business name, public phone, UPI → saved; public listing shows new phone.
- [ ] 6.5 Dashboard stats/bookings only reflect H's own data; empty states read sensibly.
- [ ] 6.6 Renew plan (₹999): sheet amount correct. **Do not pay unless you want to**; dismiss and confirm no state change.

## Phase 7 — Profile, account, legal

- [ ] 7.1 Edit name/email; add/change/remove photo → survives restart, renders everywhere.
- [ ] 7.2 Referral screen opens; share sheet works.
- [ ] 7.3 Every legal link opens (privacy, terms, support).
- [ ] 7.4 Sign out clears everything; sign back in restores data.
- [ ] 7.5 Delete account (use a throwaway account): guarded confirmation, completes, session dead, cannot log back into old data.

## Phase 8 — Failure and resilience

- [ ] 8.1 Network off during: feed load, save, upload, booking → clear error + retry, never a stuck spinner or false success.
- [ ] 8.2 Kill the app mid-payment sheet; reopen → no duplicate charge, correct state.
- [ ] 8.3 Token expiry/401 → returned to login, then back to where they were.
- [ ] 8.4 Slow network (throttle) → loading states visible, no double-submit.
- [ ] 8.5 Rotate device / background-foreground during forms → input kept.
- [ ] 8.6 Back button behaviour on every stack (no dead ends, no exit-app surprises).

## Phase 9 — UI glitch sweep (every screen, light pass)

For each: text not clipped or overlapping, buttons ≥ 44 px, keyboard doesn't hide the focused field or the primary button, images fill their frames, no layout jump on load, consistent fonts/colors, no raw keys (`setupTitle`) or `undefined`/`NaN`/`null` visible, long names/descriptions wrap.

- [ ] 9.1 Onboarding / login / interests
- [ ] 9.2 Home + category + search
- [ ] 9.3 Listing / stay detail + booking + request-sent + confirmed
- [ ] 9.4 Pass + saved + trips + notifications
- [ ] 9.5 Profile + edit profile + refer + legal
- [ ] 9.6 Provider join / setup / plan / KYC
- [ ] 9.7 Provider dashboard / bookings / chats / listing / account / listing editor
- [ ] 9.8 Small phone (≈ 5") and large phone; font scale 130 %; dark mode on (app is light-only: confirm it does not break)

## Phase 10 — Close-out

- [ ] 10.1 Razorpay: refund the ₹1 pass and ₹1 host payments; confirm refund status.
- [ ] 10.2 DB check on the server: exactly one `payments` row per order, status `paid`, no stuck `created` rows from this test that were actually paid.
- [ ] 10.3 Delete or deactivate test accounts/listings (via app or admin).
- [ ] 10.4 **Rotate the Razorpay live key secret**, update `RAZORPAY_KEY_SECRET`, recreate backend with `docker compose -f docker-compose.in.yml up -d --force-recreate --no-deps backend`, re-check `/api/health` and the webhook probe.
- [ ] 10.5 Decide on the open items: `NOTIFY_BOOKINGS`, SMTP, Sentry DSN, per-user rate limit on `/payments/order`, frontend Dockerfile Node 22.
- [ ] 10.6 Fill the run record at the top, commit this file with results.

## Failure log

| ID | What happened | Expected | Screenshot / log | Owner | Status |
|---|---|---|---|---|---|
| | | | | | |
