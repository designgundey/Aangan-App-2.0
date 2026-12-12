# Buttons

One button system for the whole app, on Apple's iOS rules (Human Interface Guidelines,
`UIButton.Configuration`). The numbers live in one place, `button` in `src/theme/index.ts`; the
components read them from there. Don't hard-code a button height, radius or pressed opacity.

## Components

| Use | Component |
| --- | --- |
| Any labelled button | `Button` from `@/ag` |
| A round icon-only button | `IconButton` from `@/ag` |
| Save to wishlist | `SaveHeart` from `@/ag` |
| Back | `PageBack` / `ScreenHeader` |

`PrimaryButton` and `SecondaryButton` in `src/components/ui.tsx` are older; they follow the same
spec, but use `Button` for anything new.

## Width

A button is always as wide as its text (and its icon or arrow), never stretched to the row or the
screen. `Button` sits at `alignSelf: 'flex-start'`; `block` no longer stretches it (it only centres
the label). Don't give a button `flex: 1`, `alignSelf: 'stretch'`, `width: '100%'` or a large
`minWidth`. Two buttons side by side each keep their own width. Keep labels short so they fit on a
360 wide phone: a card's button says "Book", not "Reserve".

## Back

On a phone the back button is in the top bar, left of the aangan logo, on every page except the
tab roots (Home, Feed, My trip, Saved, Account). `PageBack` / `ScreenHeader` hand their action to it
and draw nothing; on a wide screen they draw the round back button in the page as before.

## Sizes

| `size` | iOS name | Height | Label, space before and after | Use |
| --- | --- | --- | --- | --- |
| `md` (default) | Large | 50 | 17 semibold, 28 each side | The page's main action: Book now, Sign in, Pay, Next |
| `sm` | Medium | 44 | 15 semibold, 22 each side | Buttons in cards, lists, sheets and the footer |
| `xs` | Small | 34 | 13 semibold, 16 each side | Inline: inside a field or beside text (the search bar's Search) |

Every size keeps clear space before and after its label (the theme's `button.padX`); a button with the arrow keeps 14 between label and circle. Never tighten it in a page style. The one exception is a card's Book button on a phone under 380 wide, where the half-width card has no room.

`IconButton` is 44 round, or 34 with `small`.

Every button has a tap area of at least 44 × 44 (Apple's minimum). Anything drawn smaller (`xs`,
`IconButton small`, a plain text button) pads its tap area out with `hitSlop`.

## Styles

| `variant` | iOS style | Looks | Use |
| --- | --- | --- | --- |
| `primary` | Filled | Accent fill, white label | One per screen: its main action |
| `tonal` | Tinted | Accent tint, accent label | A strong second action |
| `std` (default) | Outline | Accent outline and label, no fill, so it never looks like a gray card or chip | Ordinary actions |
| `text` | Plain | Accent label, no fill | The quietest: Cancel, Edit, See all |
| `stop` | Destructive | Red tint, red label | Delete, cancel a booking, leave |
| `inverse` | Filled, reversed | White fill, accent label | On a coloured background (the footer box) |
| `outline` | Bordered | Accent outline and label, no fill | A quiet action that still reads as a button |
| `outlineInverse` | Bordered, reversed | White outline and label, no fill | The same on a coloured background (the footer's Give feedback) |

`IconButton`: accent outline by default, `tint` for the accent tint, `on` for a selected or danger state,
`inverse` for white on a coloured background.

## Shape and states

- Every button is a capsule (`radius: 999`).
- Labels are sentence case and stay on one line.
- Pressed: the filled accent button darkens to `rPress`; every other button dims to 70%
  (`pressedOpacity`).
- Disabled: 40% (`disabledOpacity`).
- `go` ends a button in the circled arrow used for navigation.

## Colour and contrast (light and dark)

- Fills use `c.r`. Labels and outlines on the page or a tint use `c.rInk`, the accent tuned per mode
  to read 4.5:1 on the page and on `c.rTint`. Never use `c.r` as text on a dark page.
- In dark mode `c.r` is adjusted (`fillForDark`) so white still reads on it and it stands out from the page.
- Destructive's label is `c.fail` in light mode and `c.failLine` in dark mode.
- `src/ag/__tests__/buttonContrast.test.ts` checks every style, in every theme, in both modes. If you add
  a style or a theme, add it there; a failing check means a button someone can't read.

## Choosing

1. Is it the one thing this screen is for? `primary`, size `md`.
2. Is it inside a card, list or sheet? size `sm`.
3. Could it destroy something? `stop`.
4. Is it a way out (Cancel, Not now)? `text`.
5. Is it on the accent colour? `inverse` (or `outlineInverse` for a quieter one beside it).
6. Should it be quiet but still look like a button? `outline`.
7. Otherwise `std`.
