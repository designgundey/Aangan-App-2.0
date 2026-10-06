# API wiring audit

Notes from reading the app (`1-Darjeeling-Mobile-App`) against the backend (`1darjeelingvv1`).
Status as of 2026-10-06 (updated after the second pass). Items marked **unverified** were read from code only, not run.

## Done

| What | App | Backend (branch `feat/app-wiring`, uncommitted) |
| --- | --- | --- |
| Place autocomplete beyond the bundled list | `geocodeSearch` in `HeroSearch.tsx` | existing `GET /api/geocode/search` |
| Host plan renewal (₹499) | `renewProvider` in the store, buttons on Profile and provider Listing screens | existing `provider_renewal` payment flow |
| Interests saved on the account | `setInterests` PATCHes, session adopts them | `users.interests`, `PATCH /api/users/me` |
| Server-side activity feed | `syncNotifications`, tap-to-read, read-all | `notifications` table, `/api/notifications`, hooks in bookings and payments |
| Push token storage | wrappers in `endpoints.ts` (not called yet) | `push_tokens`, `POST/DELETE /api/users/me/push-token` |
| Host profile edit incl. UPI | `app/provider/edit.tsx` (phone prefilled) | `PATCH /api/providers/me` (UPI in `extras.upi`) |
| Availability | host week strip from real bookings (`lib/hostCalendar.ts`); checkout pre-checks nights (`book/[stayId].tsx`) | `GET /api/listings/:id/availability` |
| `accepted` stat | kept in store state | already returned by `/bookings/provider` |
| N+1 in `/bookings/provider` | — | guests fetched with one `inArray` query |

**Verified:** backend `tsc` clean and the full suite passes (49 files, 522 tests, run against a
throwaway Postgres 17 on port 5544) including 14 new tests in `backend/test/appWiring.test.ts`;
migration `0016_app_wiring.sql` applies. App `tsc` clean, 41 Jest tests pass (4 new for the host
week). **Not verified:** nothing has been run on a device or against a deployed server, and the
app-side screens (feed, edit business, checkout pre-check) have no UI tests.

A real bug was caught by the new tests: `/availability` threw a 500 on an unparseable `from`.
Fixed before this note was written.

## Third pass (leftovers)

| What | App | Backend |
| --- | --- | --- |
| Trending cards editable without a release | `DealsStrip` reads the server, falls back to the built-in three | `promotions` table (seeded with those three), `GET /api/promotions`, admin `POST/PATCH/DELETE` with https-image and in-app-link validation |
| Offbeat villages | Spots page builds the rail from spots tagged `offbeat`, falls back to the built-in six | none needed — an admin tags a spot |
| Shop/café dashboard | real rating, review count, listing count; fake scans/views/deal removed | `GET /api/providers/me/stats` |
| Driver dashboard | real pending and agreed bookings; fake seats/trips removed | none (uses `/bookings/provider`) |
| Booked nights on the stay page | warning on the footer and booking card (`useDatesTaken`) | `GET /api/listings/:id/availability` |
| Push token registration | registers on sign-in if notifications are already allowed; unregisters on sign-out | `push_tokens` |

**Verified:** backend `tsc` clean, full suite 526 passing (new: promotions, stats). App `tsc` clean,
41 Jest tests. **Not verified:** nothing run on a device or against a live server.

**Deploy note:** the new backend needs `npm run db:migrate` (migrations 0016 and 0017) before the
app talks to it.

## Still open

1. **Referral rewards / redemption** — deliberately not built. Tier perks (discounts, free nights,
   free pass years) need a decision on who funds and delivers each one; `referralTiers.ts` already
   says rewards must come from aangan's side, not hosts'. Today only the pass-extension
   (`reward_days`) is real.
2. **Push delivery** — tokens are stored, nothing sends. Needs a sender worker, plus an EAS
   project id in the build (without it `getPushToken` returns null).
3. **A calendar picker on the stay page** — the page now warns when the chosen nights are taken,
   but it still has no way to pick other dates in place (the search calendars aren't per listing).
4. **Show the `accepted` count** on a screen.
5. **Promotions/offbeat admin UI** — the API exists; `frontend-admin` has no screen for it yet.

## New findings from this pass

**App**
- **Listing fetches are capped and filtered on the client.** Home and category screens request
  `limit` 60–100 and filter/sort locally (`src/data/search.ts`). Anything past the cap can't be
  found by search. The backend has `limit` only — no offset, no server-side sort or price filter.
  Fine for a small catalogue; will silently hide listings as it grows.
- **"Distance from Mall Rd" sort uses `distanceKm`.** That field exists on seed stays
  (`content.ts`). **Unverified** whether API-backed stays get a real value in `adapt.ts`; if not,
  the sort does nothing for live data. Listings do carry `latitude`/`longitude`.
- **Google sign-in is probably inert in builds.** `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` is commented
  out in `.env.example`; `LoginForm.tsx` reads it with an empty fallback. **Unverified** what the
  button does when it is empty.
- **`donation` payment flow** exists in the type and backend but has no UI.
- **Demo-only code is still shipped:** `AUTO_CONFIRM_MS` auto-confirm timer and seeded notification
  and booking rows are gated on "no API configured", so they don't affect live builds.
- **e2e suite** (`e2e/`) does not cover notifications, interests, push tokens or provider edit.

**Backend**
- **No pagination** on `/api/bookings/me`, `/api/bookings/provider` or `/api/favorites`.
- **Notification rows are never pruned.** Add a retention rule if the feed grows.
- **`kyc_status` is absent from `GET /api/providers/me`** (it is on `/me/profile`). The app's
  `ProviderDTO` type declares it optional, so nothing breaks, but the two endpoints disagree.

## Housekeeping

- Both repos are being auto-committed by something outside the session (app commit `b55d90d` landed
  on `main`; backend `1b4e778` on `feat/app-wiring`). Check that hook or tool if that is not intended.
- Run the backend tests without Docker by starting a scratch Postgres with `initdb --auth=trust`
  and setting `TEST_ADMIN_DATABASE_URL` / `TEST_DATABASE_URL` to it.

## Suggested order

1. Live test (see below), fix what it finds.
2. Server-side listing search (offset, sort, price filter) before the catalogue outgrows the cap.
3. Push sender + EAS project id.
4. Admin screens for promotions and offbeat tagging.
5. Decide referral reward mechanics.

## Live test checklist

Backend: `docker compose up -d postgres`, `cd backend && npm run db:migrate && npm run dev`
with `MOCK_OTP=true MOCK_PAYMENTS=true`. App: `EXPO_PUBLIC_API_URL` pointing at it, `npx expo start --clear`.

- Sign in (mock OTP), pick interests, reinstall/clear storage, sign in again → interests restored.
- Book a homestay as guest A; as host, see the request, accept → guest's Activity shows "accepted".
- Guest pays → both feeds show "confirmed"; host calendar strip marks those nights.
- Guest B opens the same stay and dates → "already booked" on the stay page and at checkout.
- Host: Edit business (name, UPI), Renew plan, shop dashboard shows real rating after a review.
- Home: Trending cards come from the server; disable one with `PATCH /api/promotions/:id`.
- Search: type "Lepch" → place chips from the geocoder if the built-in list has fewer than 3.
