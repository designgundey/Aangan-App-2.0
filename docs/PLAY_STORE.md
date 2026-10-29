# Google Play submission — audit and checklist

> **Superseded in part, 2026-10-29.** The app id is now `io.aangan.app`, the backend is
> `aanganerp.in`, and the data-safety answers below no longer match the app (it now has host
> location, push tokens, optional crash reports and user posts). Use **`PLAY_RELEASE_1.1.md`** for the
> current checklist; keep this file for the history and the signing/WhatsApp background.

Audited 2026-08-27 against the repository at `fix/connector-model` and the **live**
`1darjeeling.in` backend. Everything below marked *verified* was checked by running it, not
inferred from code.

Status key: **[x]** done in the repo · **[ ]** outstanding · **[!]** blocker — the app must not
be submitted while this is true.

---

## 1. Blockers

### [!] Mock OTP is live in production — anyone can sign in as anyone

Verified today against `https://1darjeeling.in`:

```
POST /api/auth/otp/verify {"phone":"+919000000042","otp":"123456"}
  → 200, valid JWT for that account
POST /api/auth/otp/send   {"phone":"abc"}
  → 200 {"sent":true,"mock_otp":"627521","hint":"Mock mode: use the OTP shown or 123456"}
```

`123456` is accepted for **every** phone number, and `/otp/send` returns the real code in its own
response body. This is a complete authentication bypass on an app that holds bookings, payment
records and government ID documents. It is not a Play policy problem — it is the reason not to
ship at all.

Fix: set `MESSAGING_PROVIDER=whatsapp` with real credentials on the host, so `MOCK_OTP`
(`backend/src/config.ts`) goes false. **The WhatsApp Cloud API provider is built and tested** —
see `docs/WHATSAPP_SETUP.md` in the main repo for the registration walkthrough.

WhatsApp rather than SMS because it is OTT, not SMS, so India's DLT registration does not apply —
that removes the longest queue from this checklist. Meta also allows an unverified business 250
business-initiated conversations per rolling 24 hours, well above launch volume, so there is no
business-verification queue to clear either.

The MSG91 SMS adapter stays in the tree, dormant and still tested, for the day the 250 cap or a
user without WhatsApp makes SMS worth the DLT paperwork. Switching is one environment variable.

**Deploy order matters.** Put the WhatsApp credentials on the host *before* switching
`MESSAGING_PROVIDER` off `mock` — the provider validates its own configuration at boot, so a
half-configured switch crash-loops the stack rather than failing at the first login.

### [!] Payments are mocked — no money is collected

`MOCK_PAYMENTS` defaults to `true` (`backend/src/config.ts:144`). A booking settles through
`/api/payments/mock/complete` with no Razorpay sheet, so the ₹1 booking fee and the ₹12 pass are
never charged. Needs live Razorpay keys and `MOCK_PAYMENTS=false`; the config refuses to boot
with `rzp_test_*` keys under `APP_ENV=production`, which is the correct guard.

Razorpay activation is its own approval queue, and now the slowest one on the list. Start it first.

### [!] `fix/otp-phone-validation` is not deployed

`/otp/send {"phone":"abc"}` still returns 200 on production, so the per-phone and platform-wide
OTP send caps merged on that branch are not actually protecting anything.

### [ ] Google's reviewer needs credentials — built, values not set

Sign-in is an OTP to an Indian phone number. Once mock OTP is off — which it must be — the
reviewer has no way in, and "cannot access the app" is one of the most common rejection reasons.

**The mechanism now exists.** Set both of these on the host and exactly one number may sign in
with a fixed code:

```
REVIEW_PHONE=+91XXXXXXXXXX
REVIEW_OTP=$(openssl rand -base64 18)
```

Set neither and the feature does not exist. What it does, and deliberately does not do:

- The match on the phone is `===`, not `phoneKey()`. A respelling of the same number is rejected,
  because widening what counts as "the review number" is how a narrow exception stops being one.
- The code is compared in constant time, through a digest so length is not leaked.
- `/otp/send` for that number dispatches nothing and spends nothing from the daily budget — the
  reviewer already has the code from the Play Console, and a real SMS would go to someone else.
- The server **refuses to boot** on a code under 10 characters or a guessable run. This credential
  never expires and the verify rate limiter is per-process and in-memory, so length is the only
  thing actually protecting it. Generate it; do not invent it.
- Production logs at every boot that review access is on, so it is not forgotten quietly.

Covered by `backend/test/reviewAccess.test.ts` and `reviewAccessConfig.test.ts`.

- [ ] Pick the number, generate the code, set both on the host
- [ ] Seed that account with a couple of bookings so the reviewer sees a populated app
- [ ] Enter the number and code under **App content → App access**
- [ ] Unset both once the app is published

### [!] No upload key exists yet

See §3.

---

## 2. Done in the repo

- **[x] Play bundle (`.aab`) build.** `build-apk.ps1` only ran `assembleRelease`; Play has not
  accepted APKs for new apps since 2021. It now takes `-Bundle` and runs `bundleRelease`:

  ```
  npm run build:aab
  ```

  It refuses to run on the throwaway test key — see §3.

- **[x] Three permissions the app never uses are gone.** Verified in the merged release
  manifest, not just the source one:

  | Permission | Came from | Why it went |
  |---|---|---|
  | `RECORD_AUDIO` | expo-image-picker plugin | No audio code anywhere in `src/` or `app/` |
  | `CAMERA` | expo-image-picker plugin | Only `launchImageLibraryAsync` is called — library, never camera |
  | `SYSTEM_ALERT_WINDOW` | React Native dev overlay | A debug artifact that was shipping in release builds |

  Done through `android.blockedPermissions` plus `cameraPermission: false` /
  `microphonePermission: false` on the plugin, so `expo prebuild` cannot reintroduce them.

  `NFC`, `USE_BIOMETRIC`, `USE_FINGERPRINT` and `READ_BASIC_PHONE_STATE` remain. They come from
  the Razorpay SDK, are genuinely used by its checkout sheet, and are all install-time
  permissions that need no declaration form. Leave them.

- **[x] A release build can no longer print a login code. Verified on the emulator.**
  `login.tsx` rendered `MOCK MODE · TAP TO FILL <code>` whenever the server sent `mock_otp`. The
  capture is now behind `__DEV__`.

  Confirmed against production with a control, 2026-08-27. Build `b26082601` displayed
  `MOCK MODE · TAP TO FILL 503724`, and tapping it signed straight in — an account takeover
  needing no tooling, just the ability to read a screen. Build `b26082701` on the same screen
  with the same number shows nothing, while the server was still answering that request with
  `{"mock_otp":"886537"}`. The server half stays open until §1 is deployed; the client can no
  longer help it.

- **[x] Account deletion now actually deletes the identity documents.** `kyc_documents` cascades
  off `providers`, so deleting an account took the *rows* — but the files those rows point at
  live in the private object-store bucket, which no database cascade reaches. Every Aadhaar, PAN
  and owner photo ever uploaded outlived the account that uploaded it.

  `deleteKycFilesOwnedBy()` in `backend/src/lib/accountCleanup.ts` now sweeps the objects, wired
  into both the self-service (`DELETE /api/users/me`) and admin (`DELETE /api/admin/users/:id`)
  paths. Covered by `backend/test/accountDeletion.test.ts` — confirmed failing without the fix.

- **[x] Web account-deletion page.** Play requires a URL, reachable without installing the app,
  explaining how to delete an account and what is kept: **`https://1darjeeling.in/delete-account`**.
  Linked from the site footer. Paste it into App content → Data deletion.

- **[x] A real upload key can be generated.** `npm run make:uploadkey` — see §3.

- **[x] Store-review sign-in.** The one credential a reviewer can actually use, scoped to a
  single number and guarded at boot — see §1.

- **[x] WhatsApp Cloud API provider.** Talks to Meta directly, no aggregator. Sends the login code
  as an AUTHENTICATION template and the three booking messages as UTILITY templates, refuses to
  record a delivery Meta did not confirm, and warns at boot on a short-lived dashboard token — the
  one that expires in 24 hours and presents as "login stopped working overnight". 21 tests in
  `backend/test/whatsapp.test.ts`; registration walkthrough in `docs/WHATSAPP_SETUP.md`.

- **[x] All four WhatsApp templates are written.** `docs/WHATSAPP_TEMPLATES.md` — bodies, variable
  mappings and a curl call each, ready to submit. The placeholder order matches what the code
  sends, which nothing checks at runtime: a mismatch delivers successfully with the values in the
  wrong slots and reports no error. `backend/test/notificationVars.test.ts` pins it.

  Fixed while writing them: `formatStay()` returned `"on 2026-09-01"`, so every message read
  "confirmed for on 2026-09-01", and a booking with no dates read "confirmed for on a date to be
  arranged". Worth catching before the copy was frozen into an approved template.

- **[x] `expo-updates` no longer ships half-configured.** It was enabled with no EAS project and
  no update URL, so it could never find an update and logged an error at launch. Now
  `updates.enabled: false`, which is what the app actually does. One line to flip back the day
  EAS Update is configured.

- **[x] The 8 missing `hi` / `bn` / `ne` keys are translated.** The filter bar rendered English
  inside a translated page. `frontend/src/locales/locales.test.js` is green for the first time.

---

## 3. Signing

The old setup had one key: `credentials/release.keystore`, password `onedarjeeling`, written in
the build script. It was never committed (`credentials/` and `android/` are both gitignored, and
neither has ever appeared in the history — checked), so this is not a leak. It is still entirely
wrong as the key that owns a Play listing, because Play binds a listing permanently to the first
key that signs an upload for it.

There are now two keys, and the build script will not confuse them:

```
npm run make:uploadkey        # once, ever
```

It writes a PKCS12 key to `%USERPROFILE%\.1darjeeling\upload-key.jks`, outside the working tree,
generates a 32-character password, prints it once, and refuses to overwrite an existing key.

- [ ] Run it, and put the file **and** the password in a password manager plus one other place.
      Losing this key means never publishing an update to the listing again.
- [ ] Export the four `ONEDARJEELING_*` variables it prints in the shell you build from.
- [ ] **Enrol in Play App Signing** when creating the release — it is the default for new apps and
      it is what makes a compromised upload key recoverable. Google then holds the app signing
      key; this one is only the upload key, and support can reset it.
- [ ] Build: `npm run build:aab`. Without the variables set it refuses, by design.

---

## 4. Already fine — no action

Verified from the built artefact and the live site, not assumed.

- [x] `io.onedarjeeling.app`, versionName `1.0.0`
- [x] **targetSdk 36 / compileSdk 36 / minSdk 24** — confirmed in the merged release manifest
- [x] versionCode is date-derived (`yyMMddNN`) and always increases; the build script stamps both
      `app.json` and `build.gradle`, then restores `app.json`
- [x] All four ABIs including `arm64-v8a`
- [x] Icons at 1024×1024, adaptive icon configured
- [x] `1darjeeling.in/{privacy,terms,refunds,contact,responsible,about}` all return 200
- [x] In-app account deletion exists: Profile → Delete account → confirmation → hard delete

---

## 5. Data safety form

The answers below are what the code actually does. Worth keeping accurate — a Data Safety
declaration that contradicts the app's behaviour is grounds for removal, and it is checked.

**Collected, linked to the user, not shared with anyone, deletable in-app:**

| Data | Why | Optional? |
|---|---|---|
| Phone number | The account identifier; OTP sign-in | Required |
| Name | Shown to a host on a booking | Required |
| Email address | Booking correspondence | Optional |
| Profile photo | Profile | Optional |
| Language, interests | Personalisation | Optional |
| Purchase history | Bookings and fees paid | Required for a booking |
| Photos uploaded to a listing | Listing content | Providers only |
| Government ID (Aadhaar / PAN / licence / owner photo) | KYC for providers | Providers only |

**Not collected — declare "No" and mean it:**

- **Location.** No location permission is declared and no location API is called anywhere in the
  app. Verified.
- **Analytics, crash logs, advertising ID.** No Sentry, Firebase, Crashlytics, AppsFlyer,
  Facebook SDK or any other analytics dependency in the mobile app. Verified in `package.json`
  and by grep across `src/` and `app/`.
- **Push tokens / device identifiers.** Notifications are strictly local
  (`src/notifications/local.ts`) — nothing is registered with a push service and nothing leaves
  the device.
- **Payment card details.** These are entered inside the Razorpay sheet and never touch this app
  or its backend. `/api/payments/verify` recomputes the signature server-side; the client cannot
  settle anything by asserting it did.

**Security practices to declare:** data is encrypted in transit (HTTPS throughout); the user can
request deletion both in-app and at `https://1darjeeling.in/delete-account`.

Answer these App content sections too:

- [ ] Ads: **no ads**
- [ ] Content rating (IARC questionnaire) — a travel booking app with no user-to-user
      messaging rates very low; answer it honestly and it takes ten minutes
- [ ] Target audience: **18+**, not designed for children
- [ ] **Financial features: yes** — the app takes payments for real-world services. Declare it.
      Declaring nothing here when the app has a checkout is a rejection.
- [ ] News app: no · Government app: no · Health app: no

---

## 6. Store listing — nothing exists yet

Take screenshots **after** §7, or they will show the junk catalogue rows and broken images.

- [ ] **App name** — ≤30 characters
- [ ] **Short description** — ≤80 characters
- [ ] **Full description** — ≤4000 characters
- [ ] **App icon** — 512×512 PNG, 32-bit, ≤1 MB
- [ ] **Feature graphic** — 1024×500 PNG or JPEG. Mandatory; the listing cannot be submitted
      without one
- [ ] **Phone screenshots** — 2 to 8, 16:9 or 9:16, each side between 320 px and 3840 px
- [ ] Tablet screenshots are optional and `supportsTablet` is false, so skip them

---

## 7. Content the screenshots will expose

Re-checked against the live catalogue and on the emulator, 2026-08-27. Two earlier claims here
were overstated and are corrected below.

- [ ] **Fabricated inventory on the home screen.** Hardcoded promo copy renders unconditionally
      in production — it is not behind `SEED_STATE`, unlike the demo bookings and the demo user.
      Same class as the "Aanya Sharma" persona, missed in that pass:

      | On screen | Reality |
      |---|---|
      | "Cafés near you · **12 open now**" | the catalogue has **4** cafés |
      | "Rhododendrons are blooming... Guided walk · Sat 6 AM · ₹350" + **"Grab a spot"** | no such booking exists; the CTA just routes to the Nature tab |
      | "BIODIVERSITY SPOTLIGHT · **APRIL**" | it is August |
      | "Toy Train rides · from ₹1,000" | hardcoded price, unverified |

      All four are plain strings in `src/i18n/strings.ts`, rendered at
      `app/(tourist)/home.tsx:160-215`. A price and a time for a walk nobody can book is the
      worst of them. The same two tiles also still use a hardcoded `<Placeholder>` instead of
      `<Photo>` — the bug fixed on Culture and Eat, missed here.

- [ ] **Junk rows are in the public feed**: `N` (homestay, Soureni Bazar), `D` (driver, `d`),
      `D` (driver, `D`), `DC CAFE` (cafe, `asdasd`). **`N` is the first card on the home feed** —
      the most prominent thing a user or a Play reviewer sees. Delete them.

- [ ] **Three images 404, not "every image".** *Corrected:* 26 of 29 image URLs return 200. Only
      the three provider uploads on `1darjeeling.in/one-darjeeling/` fail — `eazy stay`,
      `Studio 1947` and `DC CAFE` — the MinIO objects that only ever existed in the staging
      bucket. Every seeded Cloudinary/Unsplash/Pexels image serves fine, and **Cloudinary is
      healthy again** (it was 503ing on 2026-08-05). After deleting the four junk rows, only two
      real listings are missing a photo.

- [ ] **Images take ~15 seconds to appear** on a first load, on an emulator on a good connection.
      The Cloudinary sources are not sized for mobile, and on a Darjeeling mobile connection this
      will be materially worse. *Corrected:* an earlier read of "Culture renders no photos" was
      wrong — they load, just slowly.

- [ ] **The whole Nature tab is empty in production.** All four filters — Trails, Birds, Flora,
      Sanctuaries — show "Nothing listed here yet — check the other tabs", and the other tabs are
      equally empty. This is deliberate: `app/(tourist)/nature.tsx` hardcodes
      `const list = isApiEnabled() ? [] : TRAILS.filter(...)`, and the comment explains why —
      booking a seed trail "used to create a local row that auto-confirmed itself twenty seconds
      later, under a hardcoded guide's name, for a walk nobody had been told about."

      Removing the fake inventory was right. It was not followed through: the four category chips
      still render over nothing, the empty state advises checking tabs that are also empty, and
      **the home screen still advertises the guided walk that was removed** — with a price, a
      time, and a "Grab a spot" button that routes to this dead tab. Either restore the tab with
      real data or take the promotion and the chips down with the inventory.

      The species strip above it does work — it runs on live `biodiversity` listings and shows 2
      of the 4 that exist.

- [ ] **"+3 months from referrals 🎁" is shown to every pass holder**, regardless of referrals —
      `profile.tsx:132` renders it unconditionally. The same screen says "Refer & earn — 0 joined"
      two rows below, so the screen contradicts itself.

- [ ] **Every listing has null lat/long**, so nothing can be placed on a map.

---

## 8. The calendar, which is the real schedule risk

None of these can be compressed by working harder, and two of them gate §1. This list got
materially shorter when WhatsApp replaced SMS.

- [ ] **Closed testing.** A new personal developer account must run a closed test with a minimum
      number of testers opted in continuously for a fixed window before it can apply for
      production access. Google has changed both numbers more than once — read the current
      requirement in the Play Console rather than trusting any figure written down here,
      including this one.
- [ ] **WhatsApp template approval** — gates the mock-OTP fix. Authentication templates are
      usually approved in minutes; the UTILITY templates for booking messages take longer. Ship
      with `NOTIFY_BOOKINGS=false` if those are not ready.
- [ ] **Razorpay activation** — gates the mock-payments fix.

**DLT registration is no longer on this list.** It was the longest queue here, and choosing
WhatsApp over SMS removes it entirely. It comes back only if you later switch to MSG91.

Start all three before the engineering work, not after.

---

## 9. Loose ends found in the audit, not Play blockers

- **The APK will not build from the Desktop path** — react-native-reanimated's CMake dies with
  `ninja: error: manifest 'build.ninja' still dirty after 100 tries`, and clearing `.cxx` does
  not help. Build from the short-path `C:\d` mirror. Roughly 14 minutes.
