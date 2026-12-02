# 1 Darjeeling — mobile app (iOS + Android)

One Darjeeling. Every experience.

A React Native app built with Expo + TypeScript. Single codebase, real Android and iOS
builds, in the same Aangan 2.0 design as the website (aanganerp.in), talking to the same server.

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

The app follows the website's Aangan 2.0 design (`1darjeelingvv1/frontend`): the same tokens,
primitives, tabs and page layouts, ported in `docs/REDESIGN_PLAN_2026-12-01.md`.

**Tabs.** Traveller: Home, Feed, My trip, Saved, Account. Business mode: Home, Feed, Bookings
(with the waiting count), Saved, Account; the business dashboard opens from Account. Explore is
reached from Home's search and tiles, not the tab bar.

### Traveller side

| Screen | Route |
| --- | --- |
| Launch (opens Home) | `app/index.tsx` |
| Log in (phone + OTP) | `app/(onboarding)/login.tsx` |
| Pick your interests | `app/(onboarding)/interests.tsx` |
| Home: banners, search, tiles, a section per kind | `app/(tourist)/home.tsx` |
| Explore | `app/explore.tsx` |
| Category list (stays, drivers, guides, cafes, shops, spots) | `app/category/[type].tsx` |
| Homestay page | `app/stay/[id].tsx` |
| Driver, guide, cafe, shop and spot page | `app/listing/[id].tsx` |
| Host's public page | `app/host/[type]/[slug].tsx` |
| Booking request | `app/book/[stayId].tsx` |
| Request sent | `app/request-sent/[id].tsx` |
| Booking confirmed | `app/confirmed/[id].tsx` |
| Feed and new post | `app/feed.tsx`, `app/feed-compose.tsx` |
| Plan a trip | `app/plan.tsx` |
| My trip | `app/trips.tsx` |
| Saved | `app/saved.tsx` |
| Account | `app/profile.tsx` |
| Edit profile | `app/edit-profile.tsx` |
| Theme colour | `app/theme.tsx` |
| aangan pass | `app/pass.tsx` |
| Notifications | `app/notifications.tsx` |
| Refer | `app/refer.tsx` |
| Terms, privacy, refunds, about | `app/legal.tsx` |

### Business side

| Screen | Route |
| --- | --- |
| Join (pick your business type) | `app/provider/join.tsx` |
| Sign-up wizard | `app/provider/setup.tsx` |
| Business dashboard | `app/(provider)/dashboard.tsx` |
| Bookings (requests to accept or decline) | `app/(provider)/bookings.tsx` |
| Chats | `app/(provider)/chats.tsx` |
| Business profile | `app/provider/profile.tsx` |
| Listings and the listing editor | `app/provider/listings.tsx`, `app/provider/listing-editor.tsx` |
| Customise your page | `app/provider/website.tsx` |
| Documents (KYC) | `app/provider/kyc.tsx` |
| Plans and membership | `app/provider/plan.tsx` |

One app, two modes. A traveller starts a business from **Account → For businesses**, and
a host switches back with **Switch to Traveller**. In Business mode you can browse
everything; booking or saving asks you to switch first.

---

## The booking loop

1. A traveller opens a stay or a listing and taps **Request to book**.
2. Sending a request costs a small convenience fee (or is covered by the aangan pass).
3. The host sees it in **Bookings** and accepts or declines.
4. On acceptance the traveller's request turns into a confirmed booking. Phone and
   WhatsApp for the host open only then, never before.

**No-server demo:** without a backend URL, a pending request auto-confirms after 20
seconds so one person can see the whole loop (`AUTO_CONFIRM_MS` in `src/state/store.tsx`).

---

## Languages and fonts

The app ships in English; the strings live in `src/i18n/strings.ts`. Text is set in Noto Sans
(400, 500 and 600), with Noto Sans Devanagari and Bengali loaded for names written in those
scripts.

---

## Project layout

```
app/                      expo-router routes (file = screen)
  (onboarding)/           login, interests
  (tourist)/              Home
  (provider)/             dashboard, bookings, chats
  provider/               join, setup, profile, listings, editor, website, kyc, plan
  stay/ listing/ book/ …  pushed screens
src/
  ag/                     the design system: tokens, ThemeProvider, icons, primitives, chrome, cards
  theme/                  radii, spacing, fonts and layout helpers (no colours)
  components/             shared screens parts (listing detail, sheets, cards)
  provider/               host forms
  i18n/                   strings + hook
  state/                  app store: user, mode, bookings, notifications, provider profile
  api/                    the server client and its types
```

### Design notes

- **Colour comes only from the theme.** Screens read `const { c } = useAg()` or build their
  styles with `useAgStyles(makeStyles)`; nothing imports a fixed colour. The tokens in
  `src/ag/tokens.ts` mirror the website's `aangan.css` variables, and every colour is derived
  from one accent with the website's `varsFor` and `readableOnLight` (Mitti `#947C47` by default,
  13 palettes or your own colour, from **Account → Theme colour**).
- **Dark mode** uses the website's dark values; the sun/moon switch sits in the header and the
  choice is saved on the device.
- `app/dev/design.tsx` shows every primitive in the current theme.
- A host's public page paints itself in the host's business colour (`src/lib/businessTheme.ts`),
  not the viewer's.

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
