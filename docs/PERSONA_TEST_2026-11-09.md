# Persona test of the website — 9 Nov 2026

Seven people walked through aanganerp.in's website from first visit to after the trip, clicking
like a real person would, on phone (390 px) or laptop (1280 px). Each step was screenshotted.

- **Where:** a local copy of the site (website at `fix/audit-2026-11-08` 8a68dd6, the same as live
  plus 3 small commits), with test sign-in codes and test payments, so nothing touched real data.
  A few findings were rechecked on the live site as a guest (read-only).
- **Not covered:** real Razorpay payments, real WhatsApp code delivery, the mobile app, the admin
  panel screens (checked through the server only), emails, Hindi/Nepali.

## The personas

| # | Who | Device | What they tried |
|---|-----|--------|-----------------|
| 1 | **Riya**, 29, Kolkata, first visit, family of 6 | phone | Find a homestay near the Mall, book 2 nights, confirm, stay, review, book again, cancel |
| 2 | **Arjun**, 24, solo backpacker from Bengaluru | laptop | Cab from NJP to Darjeeling, Tiger Hill guide, cheap café, home delivery to his hotel |
| 3 | **Sarah**, 45, tourist from the UK (+44 number) | phone | Sign up and book |
| 4 | **Mr Ghosh**, 67, retired, large text, keyboard | phone | Read and move around the site (accessibility scan on 9 pages) |
| 5 | **Pema**, 52, homestay owner in Ghoom, low digital confidence | phone | List her homestay with the free start ("Pay later"), with only 4 photos ready |
| 6 | **Rahul**, driver | phone | Take Arjun's request, add the NJP → Darjeeling route |
| 7 | **Dawa**, café owner | phone | Turn on home delivery, answer Arjun's order |

Before the personas, the existing walk scripts ran as a baseline: all 5 host types went from
sign-up to live, and the request → accept → ₹1 fee → confirmed flow worked for homestay, driver
and guide. One baseline check failed (driver trip search, gap 3 below).

## What worked well

- Signing in from a listing comes back to the same listing with the dates still filled in.
- Request flow is clear: "Waiting for the host" sheet says what happens next, the host sees
  Accept / Decline / Call / WhatsApp, the traveller is notified when accepted.
- Buying the ₹1 pass from the confirm step confirms the booking on its own.
- After the stay: "Rate your trip" and "Share your trip story" appear; the review saves; points and
  awards update.
- Home delivery works end to end (traveller → café → Accept/Decline, shown in My Trips).
- Cancelling is a clear inline "Cancel this? Yes / No".
- Accessibility is in good shape: visible focus on every tab stop, no sideways scroll at 200% text,
  only 3 small automated-scan findings.
- Requests do close by themselves after 48 hours, as the site promises.

## Gaps

### High — blocks people or misleads them

**1. Overseas tourists cannot sign up (Sarah).**
Sign-in only offers India, Nepal, Bangladesh and Bhutan numbers. Google sign-in is off on the live
site and there is no email option, so a UK/US/European tourist cannot book anything. Worse, a UK
number typed into the default +91 box is accepted, and the code is sent to an unrelated Indian number.
*Fix:* turn on Google sign-in in production (and/or email codes), add common tourist countries,
and warn when a number doesn't look like the chosen country.

**2. The home page advertises deals that don't exist (live now).**
Three hard-coded cards in `frontend/src/pages/Discover.tsx` (copy in `locales/*.json` under
`home.deals`): "25% OFF · Monsoon escapes · Homestays from ₹1,200" (just opens the homestay list,
no discount, and it's November), "BEST SELLER · Sunrise at Tiger Hill · Full day cab + guide" (no
such bundle) and "NEW · Tea garden tours · Live tasting sessions" (opens the tourist spots list).
This is misleading advertising. *Fix:* remove them, or turn them into plain category links with no
discount/best-seller claims.

**3. Driver trip search is a dead end (Arjun).**
Searching "NJP → Darjeeling", the most common trip in the region, returned 0 drivers and "No Drivers
match", even though a driver was live (his only route was "Full-day Darjeeling sightseeing").
Routes are free text, and the matching misses natural spellings: "New Jalpaiguri → Darjeeling",
"NJP Station - Darj" and "Bagdogra airport drop to Darjeeling" all fail. *Fix:* know the aliases
(NJP = New Jalpaiguri = Siliguri station, IXB = Bagdogra, Darj/DJ), and when nothing matches show
all drivers under "May also do this trip" with the estimated fare (the server already has fare
tables in `routes/routeEstimator.ts`) instead of an empty page.

**4. Hosts' own photos are not shown.**
- If a host uploads photos but never taps "Change cover", cards and the listing header show a random
  stock photo from loremflickr.com instead of the host's first photo (`listingImage` in
  `frontend/src/lib/listingContent.ts` ignores `extras.images`). loremflickr often fails (HTTP 500),
  so in practice it's a blank card. That's how the live /drivers page looks today.
- Drivers must upload at least 6 car photos, but the listing page hides every photo for drivers
  ("Drivers get their portrait and routes instead of a place gallery" in `ListingDetail.tsx`).
  Travellers never see the car.
*Fix:* fall back to the first uploaded photo; show a "Your car" gallery on driver pages.

**5. After confirming, the traveller has no host contact on the trip (Riya).**
The request sheet promises "You get the host's number to call or WhatsApp". But confirming from
My Trips shows no confirmation screen, and the confirmed trip card has only "View listing" and
"Cancel": no phone, no WhatsApp, no address/directions, no amount to pay the host. She has to
open the listing again to find the number. *Fix:* show Call / WhatsApp / Directions and the amount
due on confirmed trip cards, and show the confirmation sheet after confirming from My Trips.

**6. A free-start host is told "Your plan is paid" (Pema).**
Pema chose "Pay later". Her dashboard immediately says "Your plan is paid. Upload your
documents…" with a ✓ next to "Plan paid", while lower down a big "Pay ₹598.80" button asks her to
pay. `verificationSteps.ts` treats free start as paid, and the same file is used in the app.
*Fix:* a "Free start" step label and wording ("You're on the free start — no payment needed until
2 completed bookings"), and make "Pay now" a quiet option rather than a main button.

### Medium — friction or confusion

7. **Host steps in the wrong order (Pema).** The top card's main button is "Upload documents", but
   any document is refused until 8 property photos are added. That requirement appears only in a
   card near the bottom of the page and in the error after trying. Small homestays may not have 8
   good photos. Put "Add photos (4 of 8)" as step 1 in the top card, and consider a lower minimum.
8. **Driver page button says "Talk to Driver"** (with a phone icon) but sends a booking request.
   The section heading "Routes (Where to - From)" is back to front.
9. **No cancellation rules where people decide.** Listing pages and the cancel prompt say nothing
   about what happens on cancelling; there is only a "Fees and refunds" link. "Paid directly to
   your host" doesn't say how or when (cash/UPI on arrival? deposit?).
10. **Trip cards say "Check-in" and "Guests" for driver and guide bookings.** Use "Date",
    "Passengers" or "People".
11. **Unclear prices.** "₹1800 / head" on homestays (say "per person per night"); cards show "₹1800"
    with no unit; cafés show "₹1800 onwards", which means nothing for a café.
12. **No capacity filter.** A family of 6 can't filter homestays by number of guests; the phone
    filter sheet only has location and sort.
13. **Splash on every page load.** The logo animation holds the page for at least 1.8 s on every full
    load, including links opened from WhatsApp and every refresh. The home page was usable after about
    3.4 s locally. Show it once per session, or never on deep links.
14. **Missing basics for cafés and spots.** Cafés have no opening-hours field. Spot pages have no entry
    fee and no "Get a driver / guide to here" link.
15. **Nothing for when a booking goes wrong.** There's no "host didn't show up" or "report a problem
    with this booking" for travellers. (Correction after the admin walk: the admin Bookings tab
    does have Accept and Cancel buttons; what was missing is the traveller's way to raise it.)
16. **Host dashboard numbers contradict each other.** "0 Bookings" next to "₹3,600 Booking value"
    (one counts completed, the other confirmed). Label them "Completed" and "Confirmed value".

### Low — polish

17. Delivery form: with no menu items listed, an empty request says "Pick at least one item" though
    there's nothing to pick (it should say "Write what you'd like"). The status "Waiting For The
    Place" is in Title Case.
18. On phones, the sticky "Request to book" bar plus the bottom nav cover about a quarter of the
    screen and hide the price breakdown while scrolling the booking form.
19. Accessibility scan: low-contrast small white text on the home hero and About page; an
    `aria-label` on a plain `div` star rating (listing page); the phone filter sheet's close (X)
    button has no label; Escape doesn't close the sheet.
20. Travellers get no notification when they send a request, only when it's answered.
21. A host who hasn't finished sign-up triggers 404 errors in the browser console on the dashboard
    (`/providers/me/profile`, `/host-feedback`). Harmless but noisy.
22. Nothing for overseas visitors: no permit information (e.g. Sikkim permits), prices only in ₹.

### Live data (already on the clean-up list)

The first two cards on the live /drivers page are test listings named "D" with blank photos;
"Rahul Chettri" appears twice, one with "Ask for price". These make a poor first impression.

## Fix status (9 Nov 2026)

Branch `fix/persona-gaps` in both repos (web/server off `fix/audit-2026-11-08`, app off `main`),
not committed yet.

| Gap | Status | What changed |
|-----|--------|--------------|
| 1 Overseas sign-up | Later (user decision) | — |
| 2 Fake deals | Fixed | Website shows only promotions from `/api/promotions` (as the app did), hidden when none. Migration 0035 switches off the three cards 0018 seeded as live (the app was showing them from the database). App-style `/category/<type>` links map to website pages. |
| 3 Driver search | Fixed (web + app) | Place names: NJP = New Jalpaiguri = Siliguri, Bagdogra = IXB = airport, Darj/DJ, Ghum/Ghoom… Drivers whose routes don't mention the trip are listed under "May also do this trip" instead of hidden. |
| 4 Host photos | Fixed (server, web, app) | Server sets the cover to the host's first photo when none is chosen (new saves + migration 0034 for existing listings). Website never uses a stock photo for a real host's listing. Driver pages show the car photos under "The car". |
| 5 Host contact | Fixed (web; app already had it) | `/bookings/me` adds `host_contact` (phone, WhatsApp, address, pin) on confirmed bookings only, and `amount_due` for homestays. Trip card shows "You're booked. Contact your host" with Call / WhatsApp / Directions. Driver/guide cards say "Date" and "Passengers"/"People". |
| 6 Free-start wording | Fixed (web + app) | Tracker step reads "Free start" and says there is nothing to pay now; the "Pay" button is outlined while free bookings are left. |

Checks: server 934 + 4 new tests, website 101 tests + build, app 208 tests, browser replay of
every gap passed (18/18), filters walk passed (it failed on the driver search before).

### Round 2 — gaps 7 to 21

| Gap | Status | What changed |
|-----|--------|--------------|
| 7 Host steps order | Fixed (web + app) | While the profile is incomplete the tracker says "Finish your profile first", lists what is missing (e.g. 8 photos) and its button opens the business profile. The 8-photo minimum is unchanged (business decision). |
| 8 Driver button / heading | Fixed | "Request this driver" (arrow, no phone icon); "Routes and fares" (web + app). |
| 9 Cancellation rules | Fixed | Under the price: "Free to cancel any time before your trip. The ₹1.20 fee comes back automatically." and how the host is paid; the cancel prompt says it is free. Wording follows the existing Refund policy, no new rules. |
| 10 Trip labels | Fixed (round 1) | |
| 11 Price units | Fixed | "/ person / night" on homestays, "₹1,800 / person", "/ day" on cards, "From ₹…" for guides, cafés and shops. |
| 12 Capacity filter | Fixed | Guests chips (Any, 2+, 4+, 6+, 8+) on homestays; the home search's guest count now filters too. |
| 13 Splash | Fixed | Full animation once per visit on the home page; shared links and refreshes skip it. |
| 14 Café hours, spots | Fixed | Optional "Opening hours" for cafés and shops (server, profile form, listing page). Spots show the entry fee from their price and a "Getting there" block: Find a driver to here / Find a guide. |
| 15 Booking problems | Fixed | "Report a problem with this booking" on confirmed trips → admin Feedback with the trip and its status → "Cancel this booking" button there. The guest is told "cancelled by the aangan team" when the team does it. |
| 16 Dashboard labels | Fixed (web + app) | "Completed stays" and "Confirmed booking value". |
| 17 Delivery copy | Fixed | "Write what you would like" when no items are listed; status in sentence case. |
| 18 Sticky bar | Fixed | Hides while the booking form is on screen. |
| 19 Accessibility | Fixed | Filter sheet: labelled close button, Escape, dialog role. Star rating has `role="img"`. Contrast fixed on the feed pill, "KYC verified" badge, hero chip and About quote (darker teal `pine-dark`). Automated scan: 0 findings on 4 pages. |
| 20 Request notice | Fixed | "Request sent" notification for the traveller. |
| 21 Console 404s | Fixed | Dashboard skips host-only calls until a business exists. |
| 22 Overseas info | With gap 1 | Deferred with overseas sign-up. |

Checks: server 941/941 (7 new tests), website 101 tests + build, admin build, app 208 tests,
browser replay 29/29.

## Admin panel walk (9 Nov 2026)

Persona 8: **Sonam, operations lead**, on a laptop and on a phone. Before the walk, a guide sent
documents, a traveller reported the shop as fake, a host posted on the feed, and Riya reported a
booking problem.

**Works end to end:** login (wrong password is refused with a clear message); the six counters;
all seven tabs load with no errors; KYC "Hosts not live yet" shows each host's stage with a
WhatsApp nudge, documents open and are approved or rejected one by one with a reason; Moderation
shows the report with a link to the listing, and feed posts and comments; Feedback shows the
trip and now cancels it; Bookings filters by status with Accept for host / Cancel; Payments
shows the GST breakup with Refund (asks first); a new tourist spot saves and lists; Deliveries
filters; Clean-up checks run on request. Usable at phone width (the top menu scrolls sideways).

**Problems found:**
1. **"Seed spots & events" was the main green button in the header.** It only adds the built-in
   spots and events that are missing, but that includes ones an admin deleted on purpose. Fixed:
   now a quiet outlined button with a tooltip saying so.
2. **"Clean user data" (delete every user) sat at the top of Users & Businesses**, the screen used
   every day, as well as in Clean-up. Fixed: removed from Users; it stays in the Clean-up tab.
3. **No search anywhere** (users, bookings, payments, listings) and no paging; with real volume,
   finding one guest's booking means scrolling the whole list.
4. **Reports can only be resolved as "Nothing wrong".** No "hide this listing", "suspend this host"
   or "delete" from the report itself; the admin must go to another tab and find it.
5. **Listings tab can only delete.** No hide/unpublish, no edit (wrong price, bad photo).
6. **The traveller drawer has no actions** (no call/WhatsApp, block, or pass extension), and the
   Feedback page shows phone numbers as plain text, not Call/WhatsApp links.
7. **Promotions have no screen.** The server supports them, but after switching off the fake
   cards nobody can add a real offer without calling the API.

## Admin modules still needed

In order of how soon operations will feel the gap:

| # | Module | Why |
|---|--------|-----|
| 1 | **Search + paging** on users, bookings, payments, listings | Basic support work ("find Riya's booking") |
| 2 | **Actions on reports** (hide listing, suspend host, delete content) | Reports are the trust and safety queue |
| 3 | **Listing management** (hide/unhide, edit price/photos/text, view as guest) | Fix bad listings without deleting them |
| 4 | **Promotions editor** (add/edit/order/switch off home cards) | Only honest way to run offers now |
| 5 | **Payments export (CSV) and GST report** for host-plan and pass payments | Monthly GST filing and accounts |
| 6 | **Host plan tools**: extend a plan, record an offline/UPI payment, change a host's free bookings | Hosts in the hills often pay offline |
| 7 | **Admin accounts and roles** (each person signs in as themselves; reviewer vs finance vs super-admin) and an **action log** (who approved, refunded, cancelled, deleted) | Today one shared env password, no record of who did what |
| 8 | **Messages to hosts/travellers** (announcement, WhatsApp template broadcast) and a **delivery log** for WhatsApp/SMS | Reach hosts during strikes, landslides, festivals; see if OTPs/alerts arrive |
| 9 | **Reports over time**: bookings, sign-ups, host funnel (signed up → documents → live), revenue by week | Know what is working |
| 10 | **Vouchers and referrals** view (codes, uses, disable) | Pending referral review has no screen |
| 11 | **Settings**: app minimum version, support phone, free-start count, prices | Today these need a server env change and redeploy |

Items 1 and 2 are small; 7 (accounts and action log) is the biggest and most important before
more people get admin access.


## Languages (website), 9 Nov 2026

English is the default; **Bengali, Hindi and Nepali** can be picked from the header on every page
(EN / বাং / हि / ने). The choice is remembered on the device and on the account (`users.language`),
so it follows the person to another device. This reverses the Sep 2026 English-only decision at the
user's request.

- **Coverage:** 2,078 of 2,301 texts in each language. The 223 left in English are the legal pages
  (Terms, Privacy, Refunds, Data deletion), on purpose: the English version is binding. Contact
  details on the Contact page also stay in English.
- **Hard-coded English removed:** about 490 texts that were typed into 39 screens now come from
  `en.json` (`ui.*`), so they translate. 17 keys that were used but missing from `en.json` were added.
- **Server texts:** notifications now store a message key and details (`notifications.msg`,
  migration 0036), so new notifications show in the reader's language; older ones stay English.
  "Still needed" profile items carry their numbers (`min`, `have`), and document names translate by
  document type (`lib/serverText.ts`).
- **Quality:** 762 texts per language were reused from the old (Sep 2026) translations; the rest
  were translated, then every translated text was reviewed against the English by a second pass
  (fixes: Hindi 180, Bengali 247, Nepali 151; e.g. Bengali "Reserve" meant "preserve", Nepali
  "Save" meant saving money). Terms were standardised per language (lists in the review notes).
- **Checked:** 14 traveller and host screens on a phone in each language — the language switches,
  no raw keys or `{{…}}`, no sideways scroll (42/42). Only place names, people's own posts and
  reviews, and old notifications remain English.
- **Before launch:** have a native speaker of each language skim sign-in, host sign-up and booking.
  The mobile app is not translated yet.

## "Get the app" popup

The "coming soon" toast is now a centred card over a blurred page: app icon, "The aangan app is on
its way", Google Play and App Store rows marked "Coming soon", and "Keep using the website". Closes
with ✕, Escape or a tap outside; translated in all four languages
(`frontend/src/components/AppComingSoon.tsx`).

## Suggested order

1. Remove the fake deals (2) and fix the photo fallback (4). Small changes, big trust gain.
2. Turn on Google sign-in for overseas tourists (1).
3. Trip-card contact and confirmation (5), and free-start wording (6). The app shares
   `verificationSteps`, so fix both together.
4. Driver search aliases and fallback (3), driver gallery (4), "Talk to Driver" label (8).
5. The rest of the medium list.

## How to rerun

Walk scripts from this session were in the session scratchpad (`walk/p1-riya.cjs` …
`p6-p7.cjs`, shared helpers in `walk/lib.cjs`). They run against a local server (:8020, mock
messaging and payments) and the website dev server (:3000), with Playwright from
`voicepad-backend/node_modules`. Copy them into `tests/walk/` in the web repo if they should be kept.
