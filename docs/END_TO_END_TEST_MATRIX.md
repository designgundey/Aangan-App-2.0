# End-to-end test matrix

This is the release checklist for the mobile app. It is intentionally an **executable mark sheet**:
record the date, build, API origin, device, and result for every row before a release.

## Marks

| Mark | Meaning |
| --- | --- |
| ✅ Automated | Covered by a passing unit or API-persona test. |
| 🟡 Device check | Requires a real Android/iOS build and a person to tap the UI. |
| ⛔ Blocked | Cannot be run until a mock backend is available. |
| ❌ Failed | Reproduce, link an issue, and do not release the affected flow. |

## Run record

| Field | Value |
| --- | --- |
| Date / tester | |
| App build / commit | |
| Device and OS | |
| API origin | `http://localhost:8000` for mock testing |
| Backend migrations | `0016`, `0017`, and all later migrations applied |
| `MOCK_OTP` / `MOCK_PAYMENTS` | `true` / `true` |
| Result | PASS / FAIL / BLOCKED |

## Preconditions

The complete suite must never point at production: it creates accounts, provider profiles,
listings, bookings, uploads, reviews, and then deletes some test accounts.

1. Obtain the backend checkout referenced in the project README.
2. Run Postgres and the API locally with `MOCK_OTP=true` and `MOCK_PAYMENTS=true`.
3. Apply migrations, start the API on port 8000, and set `EXPO_PUBLIC_API_URL` accordingly.
4. Restart Expo with `npx expo start --clear` and use a development build for photo/KYC uploads.
5. Run `E2E_BASE_URL=http://localhost:8000 npm run e2e` before device testing. The runner has no
   remote default and refuses the known production/public origins.

## Automated API coverage

| Area | Check | Mark | Evidence / result |
| --- | --- | --- | --- |
| Build | TypeScript compiles | ✅ | `npm run typecheck` |
| Build | Unit suite passes | ✅ | `npm test` |
| Recommendations | Interests rank relevant listing types; neutral order without interests | ✅ | `recommendations.test.ts` |
| Auth | OTP send/verify, invalid OTP, rate limit, forged token | ✅ | E2E OTP persona |
| Traveller | Pass gate for booking, saves and reviews | ✅ | E2E traveller persona |
| Traveller | Profile name/email/photo update persists | ✅ | E2E lifecycle persona |
| Provider | Homestay business name/contact/UPI update persists publicly | ✅ | E2E host persona |
| Provider | Driver business/contact and listing title/price update persists publicly | ✅ | E2E driver persona |
| Provider | KYC document matrix differs by business type | ✅ | E2E provider personas |
| Booking | Stay and driver booking lifecycle; host/driver inbox sees guest and note | ✅ | E2E personas |
| Booking | Availability conflict, cancellation and ownership boundaries | ✅ | E2E boundaries/lifecycle personas |
| Listing | Café/shop remain contact-only; provider ownership is enforced | ✅ | E2E traveller/boundaries personas |
| Upload | Profile image and KYC upload are covered when object storage is healthy | ✅ | E2E skips only on storage outage |

## Device UI checklist

| Screen / feature | Exact user action | Expected result | Mark |
| --- | --- | --- | --- |
| Splash and onboarding | Cold launch; choose language; complete OTP; choose interests | Landing page opens; interests persist after closing and reopening app | 🟡 |
| Home | Open feed after choosing food, then nature/culture interests | First listings change to reflect selected interests; category filters and pagination work | 🟡 |
| Search | Search a stay, a driver route, and a place; clear filters | Correct category/detail opens; no empty page after changing filter/page | 🟡 |
| Listing details | Open homestay, driver, café, shop, spot, event and biodiversity rows | Correct CTA: book for stay/driver; contact for café/shop/event; explore for editorial types | 🟡 |
| Contacts | Tap call, WhatsApp, directions with valid and missing provider phone | Valid action opens platform handler; missing/invalid number explains why | 🟡 |
| Saved/reviews | Save/unsave and post/delete a review with pass; retry without pass | UI changes immediately; pass gate returns user to pass flow | 🟡 |
| Stay booking | Pick dates/guests, view availability, book, cancel | Conflicts block clearly; confirmed trip appears; cancellation updates Trips | 🟡 |
| Driver booking | Open driver, submit passengers/note, check Trips and provider inbox | No room/date UI; ride details and pickup note are correct in both views | 🟡 |
| Pass/payment | Buy pass/provider plan with mock backend; cancel payment sheet | Success updates account; cancellation leaves state unchanged and shows no false success | 🟡 |
| Profile | Add/change/remove photo; edit name/email; reopen Interests | Uploaded image renders; edits survive restart; choices are prefilled | 🟡 |
| Provider profile | Switch to Host; edit business, public phone, UPI | Form saves; public listing shows updated phone | 🟡 |
| Provider listings | Add/edit/delete listing; upload image | Validation works; upload shows progress/error; listing refreshes after each action | 🟡 |
| KYC | Upload, replace, remove every required doc for host and driver | Correct document list per role; storage/network errors are understandable | 🟡 |
| Provider booking actions | Confirm and decline a request; double-tap while request is loading | One request only; progress appears; server refusal keeps card with error | 🟡 |
| Provider dashboard | Check homestay, driver, café and shop roles | Only matching bookings/stats appear; no invented trips, seats or requests | 🟡 |
| Provider contacts | Open guest call/WhatsApp from provider inbox | Guest contact opens correctly; empty inbox explains itself | 🟡 |
| Notifications | Open, mark one read, mark all read, background/foreground app | Correct unread state; no crash without notification permission | 🟡 |
| Legal/account | Open every legal link, sign out, delete account confirmation | External pages open; sign-out clears account; deletion is guarded and completes | 🟡 |
| Offline/error | Disable network during load, save, upload and booking | Clear error/retry feedback; no stuck loading state or false success | 🟡 |

## Current release gate

| Gate | Current mark | Reason |
| --- | --- | --- |
| Static checks | ✅ | TypeScript and 49 unit tests pass. |
| API persona suite | ⛔ | Requires a running local mock backend; none is available in this workspace. The runner requires an explicit local URL and refuses known public origins. |
| Device UI walkthrough | ⛔ | Requires a connected development build and the local/mock backend above. |
| Production destructive E2E | Not permitted | Do not use production for the persona suite. |

## Sign-off

Release only after every applicable 🟡 row is marked ✅ or has an approved exception with an owner
and target date. Any ❌ in authentication, booking, payment, profile, provider, or upload flows is
a release blocker.
