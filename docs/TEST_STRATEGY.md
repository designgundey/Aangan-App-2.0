# Test strategy

What is tested, by what, and what is not. Written 2026-10-27 after the end-to-end audit; keep it
true rather than aspirational. If a row says "not covered", it is not.

## The four layers

| Layer | Runs | Catches | Command |
|---|---|---|---|
| 1. Unit (Jest) | CI, every push | Logic that can be pulled out of a screen: prices, discounts, validation, vehicle plates, trip planning, URLs | `npm test` |
| 2. Typecheck | CI, every push | Wrong props, missing imports, string keys that do not exist | `npm run typecheck` |
| 3. API flows (`e2e/`) | Local, before a release | The contract between app and server, rule by rule: gates, money amounts, races, KYC, vouchers | see below |
| 4. Device walk | By hand, before a release | Layout, keyboard, permissions, anything a person sees | see below |

Layer 3 exists because most of the bugs found in the last audit were contract bugs that no unit test
could see: the app refusing a payment order at the wrong amount, a list that went stale after a
booking, copy promising something the server refuses. Those only show when a real server answers.

### Layer 3: API flows

```
# backend + postgres + minio, mock payments, never production
E2E_BASE_URL=http://localhost:8010 E2E_ADMIN_PASSWORD=<dev default> npm run e2e
```

The runner refuses `aanganerp.in`. It needs a backend with `MOCK_PAYMENTS=true`. Flows (personas):

| Persona | Flow it proves |
|---|---|
| Norbu | Homestay host: signup, ₹1 registration, listing, KYC matrix, admin approval, public visibility |
| Suraj | Driver: vehicle details, licence/RC/plate documents, ride requests |
| Dechen, Pema | Café and shop: trade licence, premises media, live location capture |
| Aanya | Traveller: browse, gates without the pass, ₹1 pass, booking, confirm, contact unlock, cancel |
| Rhea | Referral and vouchers: one voucher per referral, never spent by someone else, one winner when spent three times at once, restored on an unconfirmed cancel, kept on a confirmed one |
| Tashi | Host signup with a map pin: out-of-area and half pins refused, pin stored, renewal refused in the first year |
| Riya | Account lifecycle and deletion |
| Boundaries, OTP door | Authorisation, conflicts, rate limits |

### Layer 4: device walk

Debug build on an x86_64 emulator, JS from Metro, backend on the host:

1. Backend stack up (`docker compose -f <e2e compose> up -d`), health on `:8010`.
2. `android/gradle.properties`: `reactNativeArchitectures=x86_64`, `org.gradle.parallel=false`,
   `-Xmx2048m`. `JAVA_HOME` is Android Studio's `jbr`. `./gradlew :app:assembleDebug` (~12 min).
3. `EXPO_PUBLIC_API_URL=http://10.0.2.2:8010 npx expo start --port 8083`, and point the app at it
   (`run-as io.aangan.app`, `shared_prefs/io.aangan.app_preferences.xml`, `debug_http_host`).
4. Mock OTP is in the backend log (`[MOCK OTP]`) and in the `/otp/send` response.

Practicalities: the emulator is slow. Wait 10-15 s after a tap before judging. `adb input text` drops
characters, so type digits one at a time. Never press Back to hide the keyboard (it exits the app).
Fake GPS: `adb emu geo fix <lon> <lat>` (longitude first).

The live-money walkthrough in `E2E_CHECKLIST.md` is separate and still required for a release: it uses
real Razorpay and a real phone, which nothing here replaces.

### Route check

`python scripts/check-routes.py` lists every literal navigation target in `app/` and `src/` and fails
(prints `NO ROUTE`) for any that matches no screen. It cannot see targets held in variables: a
promotion card's link comes from the server, and `next=` paths and deep links come from outside. Those
land on `app/+not-found.tsx`, which always offers a way home. Run it after adding or renaming a screen.

## Coverage by flow

`U` unit, `A` API flow, `D` device walk. A dash means nothing covers it.

| Flow | U | A | D (2026-10-27) | Notes |
|---|---|---|---|---|
| Sign in with OTP | - | yes | yes | Rate limiting is API-only |
| Browse and search | yes (search, recommendations) | listing reads | list, detail, map | Filters and pagination not walked |
| aangan pass (₹1) | - | yes | yes | |
| Book a homestay | yes (discount) | yes | yes | Date picker not walked |
| Book a driver | - | yes | yes | No passenger-count control in the UI |
| Voucher: earn, apply, restore | yes | yes | apply, refer screen | Referral share sheet not walked |
| Trips, cancel | - | yes | list | Cancel sheet not walked |
| Host signup and plan | yes (form rules, places, pin) | yes | yes | Real Razorpay not walked |
| Host renewal (30-day window) | yes | yes | - | Button state not walked |
| Host KYC | - | yes (all four matrices) | checklist, live capture | Document upload not walked: the emulator has no photos |
| Listing editor | - | create/update | - | Not walked |
| Host bookings and requests | - | yes | - | Not walked |
| Café, shop, event, spot pages | - | reads | - | Not walked |
| Trip planner | yes (766-line planner) | - | - | Screen not walked |
| Notifications | - | yes | - | Deep links not walked |
| Delete account | - | yes | - | |

## Standards a flow has to meet

A flow is not done until each of these holds, and a reviewer can check them:

1. **The money figure on every screen is the same figure.** One helper computes it (`payableAmount`,
   `renewalState`); screens do not do their own arithmetic.
2. **A price or fee in copy equals the server's.** The app guards the Razorpay order amount, so a
   wrong constant is not a typo, it is a feature that does not work. Change the server and the app
   together, and the string with them.
3. **Every button does what it looks like.** If a region only opens another screen, it is not drawn as
   a set of buttons.
4. **A rule enforced by the server is enforced before the user pays.** Check on the form first (the
   map-pin region, the UPI shape), then let the server be the last word.
5. **A required field is never out of sight.** With the keyboard open, everything the form requires has
   to be reachable above the Save bar.
6. **Lists the server changes are re-read after the change.** Vouchers after a booking or a cancel,
   bookings on launch.
7. **State survives a relaunch.** Anything restored from storage is re-synced on launch.
8. **A rule with a race has a test that races it.** (Voucher spent three times at once.)

## Not covered yet, in priority order

1. **No component or screen tests.** Rules are tested by extracting them into `src/lib`. A render test
   of the setup form (pin required, suggestion chosen, UPI shown) and of the booking screen (voucher
   changes the total) would catch layout and wiring regressions. Needs `@testing-library/react-native`
   and a provider harness around the store.
2. **No linter.** The code carries `eslint-disable` comments for a tool that is not installed.
   `npx expo lint` would add one; expect a first run of warnings to triage.
3. **CI does not run layer 3.** It needs the backend and a database; it belongs in the backend
   repository's workflow, pointed at this repo's `e2e/`.
4. **Real payments and real WhatsApp OTP** are only exercised by hand, by design.
5. **Uploads from the camera and gallery** (KYC documents, listing photos) have never run on a device
   in this audit.
6. **Accessibility** (screen reader order, touch target sizes, contrast) has not been audited.
7. **Prices and policy live in three places with nothing checking they agree**: the server's
   `AMOUNTS` and renewal window, the app's `strings.ts` plus its order-amount guard, and the website's
   `en.json`. That is how the app came to say ₹999 while the server charged ₹499. A small script that
   reads the three and compares the figures would close it.
