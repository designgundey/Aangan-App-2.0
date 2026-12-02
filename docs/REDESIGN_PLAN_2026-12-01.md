# App redesign plan: bring the website's Aangan 2.0 look to the app

**Status:** Phases 0-5 done 2026-12-02 (design system, chrome, Home, Explore, category lists, listing pages, Account and Theme, host forms and dashboard). Still on their old layouts with the new colours and font: onboarding wizard, KYC, host bookings, plans, public host page. Phase 6 next.
**Web reference:** `1darjeelingvv1/frontend` on `fix/qa-security-report`
**App:** this repo, from `fix/persona-gaps` at `a326b53`

## Why

The website was rebuilt from 2026-11-15 to the Aangan 2.0 prototype: Mitti brown by default with red and 11 other colours to choose from, creme and blush cards, pill buttons with a circled arrow, a photo carousel home, and one question per screen in the flows. The app kept its older green design. Features were ported one at a time, but the look never was, so the app now looks like a different product.

## Where the two stand

| | Website | App today |
|---|---|---|
| Colour | One accent drives 17 variables (`varsFor`), Mitti #947C47 by default, 13 palettes plus your own colour, chosen at runtime | Static green `colors.ts` read at module scope by 55 files; 199 raw hex literals outside the theme |
| Dark mode | Yes (sun/moon in the header) | No (being added) |
| Font | Google Sans Flex, then Noto Sans; Devanagari and Bengali fallbacks | DM Sans; the Devanagari and Bengali fonts are referenced but never loaded |
| Cards | Creme gradient `Box`, radius 22, warm shadow | White card, radius 16 |
| Buttons | Primary 56px accent fill with a circled arrow; std outline 52px; tonal; text; small 44px | `PrimaryButton` 50px green; `SecondaryButton` |
| Tabs | Traveller: Home, Feed, My trip, Saved, Account. Host: Home, Feed, Bookings, Saved, Account | Home, My trips, Feed, Explore, Profile |
| Icons | The prototype's own 24px line icons plus Phosphor | Phosphor |
| Booking | On the listing page (`?book=`), fee in a sheet | Separate `stay/[id]`, `listing/[id]` and `book/[stayId]` screens |

## How

1. **Tokens before screens.** A new `src/theme/ag.ts` mirrors `aangan.css` (the same variable names, so a web line maps to an app line). A `ThemeProvider` derives the variables from one accent with the web's `varsFor` and `readableOnLight`, already ported in `src/lib/businessTheme.ts`. Screens read them through `useAg()`, so changing the colour repaints the app without a restart.
2. **Primitives next.** Each web primitive in `components/ag/` gets one React Native twin with the same name and variants: `Button`, `IconButton`, `Chip`/`Chips`, `TextField`/`TextArea`/`SelectField`, `PageHead`, `SecHead`, `Box`, `Status`, `Seg`, `StepBar`, `Option`, `MenuIcon`, `Fold`, `Sheet`, and `Icon` with the prototype's paths in react-native-svg. Screens are then built from these and nothing else.
3. **Screen by screen, against the web at phone width.** Each screen is compared with the web page at 390px, region by region, then checked by a separate agent.
4. **Behaviour stays.** Only the look and layout change. Bookings, fees, the contact rule, plans and KYC keep their current app logic unless the web flow differs. Where it differs, the plan names it.
5. **Old colours go.** As each screen moves over, its `colors.*` and hex literals go. When the last screen is done, `colors.ts` is removed.

## Phases

Each phase ends with a commit, an APK and screenshots against the web.

| # | Phase | What changes | Size |
|---|---|---|---|
| 0 | **Foundation** | `ag.ts` tokens, ThemeProvider (Mitti default, saved choice), fonts, Icon set, all primitives, a hidden screen showing every primitive | Large, 2–3 days |
| 1 | **Chrome** | Header (wordmark, Beta, search, bell, Log in), new bottom tabs and host tabs with the Bookings badge, round back button, toasts, the "Switch to Traveller?" prompt | Medium, 1 day |
| 2 | **Discovery** | Home (carousel hero, red search row with typewriter, 2-column tiles, List your business, a section per kind), Explore, Category (search pill, filter and voice, filter panel, stay cards, Find a ride), the search sheet | Large, 2–3 days |
| 3 | **Listing and booking** | Detail hero (16:10, photo strip, verified, host line, pill row), sections, fixed book bar; booking steps with StepBar; fee sheet; request sent and confirmed screens | Large, 2–3 days |
| 4 | **Traveller account** | Account (profile head, menu rows, business card with the mode switch), Edit profile, **Theme colour page**, My trips (filter tiles, trip cards), Saved, Feed, Plan a trip (one question per screen), Pass/membership, Notifications, Login, Refer | Large, 3 days |
| 5 | **Host** | Onboarding wizard (type tiles, one question per screen, review, done), Dashboard (listing cards with pass, stats, next step), Bookings, Business profile and listing editor (Fold cards), Customise page, public host page (services grid, view switch), KYC, plans | Large, 3 days |
| 6 | **The rest** | About, legal pages, not found, update gate, empty and error states; README and screen table brought up to date; `colors.ts` removed | Small, 1 day |

With dark mode, that is roughly **16–19 working days**, done in order. Each phase can ship on its own, because untouched screens keep working on the old colours until their turn.

## Checks for each screen

- Built only from the primitives, with no colour literals. A grep on `#[0-9A-F]{6}` in the screen should find nothing.
- The same regions in the same order as the web page at 390px, the same words (from `strings.ts`), and the same states (loading, empty, error, saved).
- Readable in every palette. Contrast is checked with the web's `readableOnLight` rule.
- 44pt touch targets, labels on icon buttons, typecheck and Jest pass.
- A screenshot from the emulator beside the web's, kept in `docs/redesign-shots/<phase>/`.

## Decisions (taken by the owner 2026-12-01)

1. **Dark mode: included.** Every screen is built in light and dark from Phase 0, using the website's `html[data-mode="dark"]` values. A sun/moon switch goes in the header, and the choice is saved on the device. This adds about 2 days across the phases.
2. **Tabs: the website's.** Traveller: Home, Feed, My trip, Saved, Account. Host: Home, Feed, Bookings (with the waiting count), Saved, Account. Explore leaves the tab bar and is reached from Home's search and tiles.
3. **Font: Noto Sans**, the website's fallback, with Noto Sans Devanagari and Bengali loaded as well. This fixes the app's script fonts that were referenced but never loaded.
4. **Booking: separate screens, new look.** The stay, listing and booking screens stay as they are and are restyled to the website's design.

## Out of scope

Server changes, new features, and the admin app. Anything the redesign shows to be broken is noted and fixed separately.
