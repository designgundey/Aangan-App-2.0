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

## Still to wire (feature work, not quick)

1. **Availability in the guest date picker** — the checkout now pre-checks the chosen nights, but
   the search calendars (`HeroSearch`, `SearchWidget`) are not per listing, so they can't grey
   out booked nights. A per-listing picker on the stay page would use the same endpoint.
2. **Driver dashboard** — seats 7/10, ₹2,100, trip names are literals. Trips/seats are not modelled.
3. **Shop/café dashboard** — scan bars, "34 pass scans", "★ 4.7 · 96 reviews" are literals.
   Rating/review count can come from `reviews`; scans need a table or the tile should go.
4. **Home "Trending" deals** and **Offbeat villages** are hardcoded with Unsplash URLs.
5. **Referral rewards** are display only (`referralTiers.ts`); no vouchers or redemption.
6. **Push delivery** — register the Expo token from the app (needs the EAS project id and a
   permission-timing decision) and add a sender worker on the backend.
7. **Show the `accepted` count** — it is in state now; no screen displays it yet.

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

1. Decide on shop/driver dashboards: build the data or remove the fake tiles.
2. Per-listing date picker on the stay page using the availability endpoint.
3. Push registration + sender.
4. Server-side listing search (offset, sort, price filter) before the catalogue outgrows the cap.
