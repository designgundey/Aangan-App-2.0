# Google Play release: aangan 1.1.0

Status as of **2026-10-29**. This replaces the stale parts of `PLAY_STORE.md` (written in August
against `1darjeeling.in` and the old `io.onedarjeeling.app` id). Where the two disagree, this file is
current.

- App id: **`io.aangan.app`** · version **1.1.0** · versionCode date-derived (`yyMMddNN`)
- Backend: **`https://aanganerp.in`** (prod branch, deployed by hand on the VPS)
- Everything below marked *verified* was checked against the live site or a real build on the date
  above.

---

## 1. Store listing text (ready to paste)

**App name** (30 max)

> aangan: Darjeeling stays & taxis

**Short description** (80 max)

> Book local homestays, taxis, cafés and shops across Darjeeling, direct from hosts.

**Full description** (4000 max)

> aangan connects travellers with the families and small businesses of the Darjeeling hills: homestays, shared and private taxis, cafés and local shops, all run by people who live here.
>
> **For travellers**
> • Find homestays, drivers, cafés and shops around Darjeeling, Kalimpong, Mirik and beyond
> • See each place on a map, with photos, prices and honest reviews from other guests
> • Request a stay or a ride and hear back from the host directly; there is no booking commission
> • Plan your days with the trip planner and the Darjeeling spots guide
> • Read the host feed: what is new at each place, in the host's own words
> • Save places for later and get reminders before your trip
>
> **For hosts**
> • List your homestay, taxi, café or shop in a few minutes, with photos and a verified map pin
> • Get booking requests on your phone and accept or decline them
> • Post updates to the host feed: a new room, a seasonal dish, the view this morning
> • Every host is verified by our team before their listings go live, so guests can trust what they see
>
> **Safe and fair**
> • Report any listing, review or post that looks wrong; our team reviews every report
> • Block anyone whose reviews or posts you do not want to see
> • Delete your account and your data at any time from the app or at aanganerp.in/delete-account
>
> aangan is made in Darjeeling by Studio 1947.

**Category:** Travel & Local · **Contact email:** team@1947.io · **Website:** https://aanganerp.in ·
**Privacy policy:** https://aanganerp.in/privacy

**Graphics still needed (only the owner can make these):**

- [ ] App icon 512×512 PNG (export `assets/icon.png` at 512×512)
- [ ] Feature graphic 1024×500 (mandatory)
- [ ] 2–8 phone screenshots. Take them **after** §4 cleanup, on a real phone or the emulator, signed
      in as a real host and as a traveller: Home, a homestay page, the map, the host feed, booking
      request, host dashboard.

---

## 2. App content answers (Play Console → App content)

### Data safety

What the app actually does today. A declaration that contradicts the app is grounds for removal.

**Data collected (all linked to the user, none shared with third parties, none sold; deletable):**

| Data type (Play's term) | What and why | Required? |
|---|---|---|
| Phone number | Account sign-in by WhatsApp code | Required |
| Name | Shown to a host on a booking, and on reviews | Required |
| Email address | Optional profile email; Google/Apple sign-in; booking emails | Optional |
| Photos | Profile photo, listing photos, review and feed-post photos | Optional (hosts need listing photos) |
| Approximate and precise location | **Hosts only:** a map pin for a listing, and a one-time GPS reading taken at the premises to verify a café, shop or driver. Travellers are never asked. | Optional, hosts only |
| Purchase history | Host plan payments and bookings | Required for those features |
| Government ID / other ID documents | Host verification (KYC): Aadhaar, PAN, licence, owner photo, vehicle video | Hosts only |
| Other user-generated content | Reviews, host feed posts, reports | Optional |
| Crash logs and diagnostics | **Only if** `EXPO_PUBLIC_SENTRY_DSN` is set in the build: errors, screen, app version. No personal data (`sendDefaultPii: false`). If the build has no DSN, answer "No" here. | Not optional when on |
| Device or other IDs | Expo push token, so booking and feed alerts reach the phone | Required for notifications |

**Not collected:** advertising ID, contacts, SMS, call logs, calendar, audio, health, financial
account numbers (card details are entered inside Razorpay's own sheet and never reach aangan).

**Security practices:** encrypted in transit (HTTPS only) · users can request deletion in the app
(Profile → Account → Delete account) and at **https://aanganerp.in/delete-account**.

### Other sections

- **Ads:** no ads
- **App access:** sign-in required. Set up the review login (§3, step 4) and enter it here.
- **Content rating (IARC):** travel/booking. Answer **yes** to "users can interact or exchange
  content" (reviews and the host feed). Moderation exists: report, block, admin hide/delete
  (verified live 2026-10-29). No violence, gambling or mature themes.
- **Target audience:** 18+; not designed for children.
- **Financial features:** yes, the app takes payments for real-world services (host plan, bookings).
- **Government / news / health app:** no.
- **Account deletion URL:** https://aanganerp.in/delete-account (verified 200).

---

## 3. Release steps, in order

Owner-only steps are marked **(you)**: they need your accounts, keys or credentials.

1. **[x] Real login codes in production.** Done: login codes go through Interakt (WhatsApp).
   Evidence from the production boot log of 2026-10-28: with `MESSAGING_PROVIDER=mock` the server
   either refuses to boot or logs "the 123456 universal code is active" on every start, and
   neither appears. Phone validation is also live (`/otp/send` rejects `"abc"`).
2. **[x] Live payments.** Done: the same boot log has no "MOCK_PAYMENTS=true … no money will be
   charged" line. With `MOCK_PAYMENTS=false` the server will not boot without Razorpay keys, and
   refuses `rzp_test_*` keys in production, so live keys are set. The host plan charges ₹499 / ₹999.
3. **[x] Booking alerts on WhatsApp (Interakt).** Done 2026-10-29: the three templates
   `aangan_booking_confirmed_guest`, `aangan_booking_confirmed_host` and
   `aangan_booking_cancelled_guest` are approved, set in the VPS `.env`, each test-sent with
   `npm run notify:test` (all accepted by Interakt), and `NOTIFY_BOOKINGS=true` is live.
   How it was done, for next time: follow "Using Interakt" at the top of
   `docs/WHATSAPP_TEMPLATES.md` in the backend repo: create the three Utility templates
   (`aangan_booking_confirmed_guest`, `aangan_booking_confirmed_host`,
   `aangan_booking_cancelled_guest`), put the names in the VPS `.env`, check each with
   `npm run notify:test`, then set `NOTIFY_BOOKINGS=true`. Needs backend branch
   `feat/interakt-booking-alerts` merged for the test command. Email is separate: add the `SMTP_*`
   settings when you have them.
4. **(you) Reviewer login.** Pick a number, generate a code (`openssl rand -base64 18`), set
   `REVIEW_PHONE` and `REVIEW_OTP` on the VPS, restart the backend, and enter both under App access.
   Seed that account with a booking so the reviewer sees a populated app.
5. **(you) Android push.** Without this, Android phones get no push alerts (in-app notifications
   still work). The app side is ready: `app.config.ts` picks up `google-services.json` by itself.
   1. https://console.firebase.google.com → **Add project** → name it `aangan` (Analytics can be
      off; the app does not use it).
   2. In the project → **Add app → Android** → package name **`io.aangan.app`** → Register →
      **download `google-services.json`**. Skip the SDK steps; Expo does them.
   3. Copy that file to the root of **`C:\b`** (the build folder) and of the Desktop project. It is
      gitignored.
   4. Firebase → Project settings → **Service accounts** → **Generate new private key**. This
      downloads a JSON key.
   5. https://expo.dev → project (id `f1a31fb8-…`) → **Credentials → Android → `io.aangan.app`** →
      **FCM V1 service account key → Upload** the JSON from step 4. (Or `npx eas credentials`.)
      The backend sends alerts through Expo's push service, which uses this key to reach FCM.
   6. Build (step 8). On a phone: sign in, allow notifications, then have someone confirm a booking.
      The alert should arrive with the app closed.
6. **(you) Optional crash reports.** Create a Sentry project and set `EXPO_PUBLIC_SENTRY_DSN`
   before building. Update the Data safety answer to match.
7. **Clean the live catalogue** (§4) before screenshots.
8. **Build the bundle (you, on this PC):**
   ```
   # in PowerShell, with the four values from your password manager
   $env:ONEDARJEELING_STORE_FILE = "$env:USERPROFILE\.1darjeeling\upload-key.jks"
   $env:ONEDARJEELING_STORE_PASSWORD = "…"
   $env:ONEDARJEELING_KEY_ALIAS = "…"
   $env:ONEDARJEELING_KEY_PASSWORD = "…"
   # Build from the short-path worktree C:\b: the native build fails on the long Desktop path,
   # and `subst` does not help (codegen sees two different roots). C:\b is a git worktree of this
   # repo, so bring it up to date first.
   cd C:\b
   git checkout --detach main; npm ci
   npm run build:aab -- -ApiUrl https://aanganerp.in
   ```
   Verified 2026-10-29: a test-key APK of 1.1.0 built from `C:\b` in about 9 minutes (x86_64
   only), installed on the emulator, and ran against aanganerp.in with no crash.
   The upload key already exists at `%USERPROFILE%\.1darjeeling\upload-key.jks`. **Enrol in Play
   App Signing** when you create the release.
9. **Closed testing.** A new developer account must run a closed test with the minimum number of
   testers for the minimum period shown in the Play Console before it can request production.
10. **After 1.1.0 is live in Play:** set `APP_MIN_VERSION=1.1.0` and `APP_LATEST_VERSION=1.1.0` on
    the VPS, so later releases can retire old builds.

---

## 4. Live content to fix before screenshots (verified 2026-10-29)

- [ ] **Two junk driver listings named "D"** are public. Delete them in the admin panel
      (Dashboard → Services).
- [ ] **32 of 36 listings have no map pin.** Hosts can now set one from Edit listing (search a place
      or use their location). Ask the main hosts to do it, or set pins from the admin side.
- [ ] **Home "Trending" promotions show claims nothing backs:** "25% OFF · Monsoon escapes",
      "BEST SELLER · Sunrise at Tiger Hill", "NEW · Tea garden tours". Once backend branch
      `feat/promotions-admin` is deployed, open **admin → Promotions** and switch them to Hidden
      or edit the tags (no strip at all is fine). From that release, neither the website nor app
      1.1.0 shows built-in stand-ins any more; with nothing switched on the strip disappears.
- [ ] **The host feed is empty.** Ask two or three verified hosts to post before screenshots.
- [x] The made-up home copy from the August audit ("12 open now", the guided walk with a price and
      "Grab a spot", "SPOTLIGHT · APRIL", "+3 months from referrals") is no longer shown anywhere.
      The unused strings were deleted on 2026-10-29.
- [x] Policy pages load: /privacy, /terms, /refunds, /contact, /delete-account (all 200).
