# 1 Darjeeling — mobile app (iOS + Android)

One Darjeeling. Every experience.

A React Native app built with Expo + TypeScript from the `1Darjeeling App v2` design
handoff. Single codebase, real Android and iOS builds. Every screen in the handoff is
implemented, plus the working request → confirm → confirmed booking loop that ties the
tourist and provider sides together.

---

## Run it

```bash
npm install
npx expo start
```

### Connecting the backend

The app talks to [`Studio-1947/1darjeelingvv1`](https://github.com/Studio-1947/1darjeelingvv1)
when `EXPO_PUBLIC_API_URL` is set, and falls back to the bundled seed content when it
isn't — so it still runs, and demos, with no server.

```bash
cp .env.example .env          # EXPO_PUBLIC_API_URL=http://localhost:8000
npx expo start --clear        # Expo only re-reads env on a cold start
```

Bring the backend up first (from its own checkout):

```bash
docker compose up -d postgres
cd backend && cp .env.example .env && npm install
npm run db:migrate && npm run dev        # listens on :8000
```

Seed listings need an admin JWT — see that repo's README for `POST /api/admin/seed`.
Keep `MOCK_OTP=true` and `MOCK_PAYMENTS=true` in the backend's `.env` for development:
the login screen then shows the OTP it was issued, and bookings can settle without a
real Razorpay account.

In an Expo development build, the temporary app access code is `0000`. It is mapped
to the backend's mock-only OTP and is excluded from production builds. Do not enable
mock OTPs or universal access codes in production.

Booking confirmations are shown in the app's Activity feed and as an on-device local
notification when the guest permits notifications. This does not use WhatsApp or SMS.

**What is wired:** listings (`GET /api/listings?type=homestay`), OTP login
(`/api/auth/otp/send` + `/verify`), bookings (`POST /api/bookings`,
`GET /api/bookings/me`, `PATCH /api/bookings/:id/cancel`) and the fixed-price payment
flows (`booking_commission` ₹1, `platform_support` ₹12 — the pass —
`provider_registration` ₹99).

**Where the two models differ**, handled in `src/api/adapt.ts`:

- A listing stores **one flat price** and has no room, rate-plan or cancellation-policy
  column. The booking funnel needs rate plans, so a standard three-plan ladder is derived
  from that price. Any stay whose plans came from there sets `derivedRates`, and the rate
  list says so on screen — a presentation default is never passed off as real inventory.
  A listing that publishes `extras.rates` drives the app directly instead.
- The backend has no place to store a fare breakdown and charges a flat ₹1 commission, so
  the itemised fare stays on the device alongside the booking id.
- A booking becomes `confirmed` server-side only once a payment against it settles, so an
  instant-confirm rate is three calls: create booking → create order → settle.

Then scan the QR code with **Expo Go** (iOS App Store / Play Store) — the app runs on a
real phone in seconds, no Xcode or Android Studio needed.

Other entry points:

```bash
npm run android    # Android emulator / connected device
npm run ios        # iOS simulator (macOS only)
npm run web        # browser, handy for quick layout checks
npm run typecheck  # tsc --noEmit
E2E_BASE_URL=http://localhost:8000 npm run e2e  # destructive API personas; mock backend only
```

## Ship it

The project is bare Expo — no native folders checked in, so `expo prebuild` regenerates
them from `app.json` whenever you need them.

```bash
npm install -g eas-cli
eas login
eas build --platform android --profile preview     # installable .apk
eas build --platform all --profile production      # .aab + .ipa for the stores
```

`eas.json` ships with three profiles: `development` (dev client), `preview` (internal
APK), `production` (store builds). Bundle identifiers are `io.onedarjeeling.app` on both
platforms — change them in `app.json` before your first store submission.

To build locally instead: `npx expo prebuild` then `npx expo run:android` / `run:ios`.

---

## What's in here

### Tourist side

| Design | Screen                  | Route                            |
| ------ | ----------------------- | -------------------------------- |
| 0A     | Splash                  | `app/index.tsx`                  |
| 00     | Choose language         | `app/(onboarding)/language.tsx`  |
| 0B     | Login — mobile + OTP    | `app/(onboarding)/login.tsx`     |
| 0C     | Pick your vibe          | `app/(onboarding)/interests.tsx` |
| 01     | Home / discover         | `app/(tourist)/home.tsx`         |
| 03     | Stays — search results  | `app/(tourist)/stays.tsx`        |
| 02     | Homestay detail         | `app/stay/[id].tsx`              |
| 02B    | Booking request sheet   | `app/request/[stayId].tsx`       |
| 04     | Rides & local drivers   | `app/(tourist)/rides.tsx`        |
| 05     | Eat & shop              | `app/eat.tsx`                    |
| 06     | Biodiversity / nature   | `app/(tourist)/nature.tsx`       |
| 07     | Culture & highlights    | `app/(tourist)/culture.tsx`      |
| 08     | Tourist pass — ₹12/year | `app/pass.tsx`                   |
| 09     | Booking request sent    | `app/request-sent/[id].tsx`      |
| 11     | Confirmation            | `app/confirmed/[id].tsx`         |
| 12     | My trips                | `app/trips.tsx`                  |
| 13     | Notifications           | `app/notifications.tsx`          |
| 14     | Tourist profile         | `app/profile.tsx`                |
| 15     | Refer & earn            | `app/refer.tsx`                  |

### Provider side

| Design   | Screen                             | Route                          |
| -------- | ---------------------------------- | ------------------------------ |
| P1       | Join as a provider                 | `app/provider/join.tsx`        |
| P2       | Listing setup & KYC                | `app/provider/setup.tsx`       |
| P3       | Provider plan — ₹99/year           | `app/provider/plan.tsx`        |
| P4/P5/P6 | Homestay / driver / shop dashboard | `app/(provider)/dashboard.tsx` |
| 10       | Push & confirm a request           | `app/(provider)/bookings.tsx`  |
| P7       | Listing editor                     | `app/(provider)/listing.tsx`   |
| —        | Chats inbox                        | `app/(provider)/chats.tsx`     |
| —        | Provider account                   | `app/(provider)/account.tsx`   |

One app, two modes. A tourist becomes a provider from **Profile → Run a homestay, taxi
or shop?**, and switches back from **Provider → Profile → Switch to tourist mode**.

---

## The booking loop

This is the part of the design that had to actually work, and it does:

1. Tourist opens a stay → **Request to book** → the request sheet.
2. Without a pass, the sheet's CTA becomes **Get the pass · ₹12** and routes to the pass
   screen. Browsing is always free; only booking needs a pass — exactly as designed.
3. Sending a request creates a `pending` booking, fires a "request sent" notification,
   and lands on the tracker screen (09).
4. The provider sees it under **Needs your action** on their dashboard and in the
   Bookings tab (10). Tapping **Confirm** issues a booking code and notifies the tourist.
5. The tourist's tracker flips straight to the confirmation screen (11), the code and
   host contact unlock, and the trip appears in My Trips with a **CONFIRMED** badge.

**Demo convenience:** so one person can see the whole loop without two phones, a pending
request auto-confirms after 20 seconds. Confirming manually from provider mode cancels
that timer. The constant is `AUTO_CONFIRM_MS` in `src/state/store.tsx` — delete it and
the timer when you wire a real backend.

Rides and guided walks use the same loop, and a provider only sees requests for the kind
of business they run.

---

## Languages

English, हिन्दी, বাংলা and नेपाली, switchable at first launch and any time from
**Profile → Language**. The choice persists across restarts.

App chrome — nav, buttons, headings, statuses — is translated in
`src/i18n/strings.ts`. Listing content (homestay names, host names, places) stays in its
original form, as it would in a real marketplace.

Bricolage Grotesque and Instrument Sans have no Devanagari or Bengali glyphs, so
`src/theme/typography.ts` swaps in Noto Sans for those scripts automatically. Every piece
of text goes through the `<Txt>` component, which is what makes that swap invisible —
including the small monospace slab labels, which fall back to the script font rather than
rendering as boxes.

---

## Project layout

```
app/                      expo-router routes (file = screen)
  (onboarding)/           language → login → interests
  (tourist)/              5-tab bar: Home, Stays, Rides, Nature, Culture
  (provider)/             5-tab bar, labels change with the provider's role
  stay/ request/ …        pushed + modal screens
src/
  theme/                  colours, typography, radii, shadows — ported from the CSS
  components/             Txt, Card, Chip, Tag, buttons, tab bar, placeholders
  i18n/                   4-language strings + provider/hook
  state/                  app store: pass, bookings, notifications, provider profile
  data/content.ts         seed content — the one file to replace with API calls
```

### Design fidelity notes

- Colours, type sizes, radii and spacing are taken from the prototype CSS rather than
  eyeballed. `src/theme/colors.ts` is the single source of truth.
- The design swaps different items into the bottom nav per screen (Trips replaces Rides
  on screen 12, Profile replaces Culture on screen 14). A real tab bar has one fixed set,
  so the five discover destinations stay in the bar and Notifications, Trips and Profile
  live in the Home header row.
- Photos are still the striped placeholders from the design, each labelled with the shot
  it's waiting for (`<Placeholder label="homestay photo — tea garden view" />`). Swap them
  for `<Image>` when the photography lands.

### Still to come (from the handoff's own Next Steps)

- Chat thread UI (the inbox is built; opening a thread is not)
- Review-writing flow, SOS / offline mode, guide dashboard
- Real photography and a full translation pass on listing content
- Backend: auth, bookings, payments (UPI), and push notifications for the confirm step

---

## State & persistence

`src/state/store.tsx` is a reducer + context holding the user, pass status, mode,
provider profile, bookings and notifications, persisted to `AsyncStorage`. Swapping it
for a real API means replacing `requestBooking` / `confirmBooking` with network calls —
no screen touches storage directly.

To reset the app to a first-run state, clear app data (Android) or reinstall (iOS); in
Expo Go, shake → Reload after clearing storage.

## Building an APK locally

```sh
npm run build:apk
```

Produces `android/app/build/outputs/apk/release/app-release.apk`, installable with
`adb install -r <path>`. No Expo account needed — it uses the JDK that ships with Android Studio
and the Android SDK you already have for the emulator.

Two things worth knowing before you hand the file to anyone:

**The server is baked in.** `EXPO_PUBLIC_API_URL` is inlined at build time and there is no runtime
switch, so the APK talks to whatever `.env` said when it was built, forever. Build for a different
one with `pwsh scripts/build-apk.ps1 -ApiUrl https://1darjeeling.in`.

**The signing key is a throwaway.** The script generates one with a known password inside the
gitignored `android/` directory, which is fine for putting a build on a phone and nothing else. A
Play Store release must be signed with a key you generate, back up and keep — lose it and you can
never publish an update to that listing again. That is what EAS-managed credentials exist for.

`android/` is gitignored and regenerated by `expo prebuild`, which is why the signing setup lives
in the script rather than in the repo: it has to be re-applied after every clean.

### When a build fails

Two failures come from a Gradle that was interrupted, and neither error names the real cause. The
script now clears both before it starts, but if you hit them running Gradle by hand:

- **"Timeout waiting to lock journal cache"** — another Gradle still holds `~/.gradle/caches`. The
  PID it names is the owner. Stop it; two builds cannot share the cache.
- **"ninja: error: manifest 'build.ninja' still dirty after 100 tries"** — half-written native
  build state. Delete every `.cxx` directory under `node_modules` and build again. It reads like a
  toolchain bug and is not one.

The C++ in `expo-modules-core` and `react-native-reanimated` is compiled for four ABIs, and from
cold that is most of the build time. It caches, so later builds are far quicker.

npm ci # only if node_modules is suspect
npm run build:apk -- -ApiUrl https://aanganerp.in # signed tester APK, pinned to production
npm run build:aab -- -ApiUrl https://aanganerp.in # Play bundle (needs the upload key env vars)


docker compose -f docker-compose.in.yml up -d --force-recreate backend
sleep 10
docker compose -f docker-compose.in.yml ps
docker compose -f docker-compose.in.yml logs --tail 80 backend
curl -i http://127.0.0.1:8092/api/health
curl -i https://aanganerp.in/api/health
<!--  -->

cd /var/www/1darjeeling-in
export IMAGE_TAG=bd62b5f0b3b5c16cac1a67d9a84747fefb93330f
docker compose -f docker-compose.in.yml pull backend nginx
docker compose -f docker-compose.in.yml up -d --wait
