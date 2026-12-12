# Backend actions from the app redesign (2026-12-12)

What the app now shows or sends that the backend does not support yet. Each item says what the app
does today as a stopgap, and what the backend needs. Ordered by impact.

## 1. Booking several rooms at once (homestays) — important

**App now:** on Review your booking a guest can pick several room types and a count of each
(e.g. 2 × Mountain view double, 1 × Family room). The request still has only one `room` field, so
the full choice goes in `notes` as text: `Rooms: Mountain view double × 2, Family room × 1.`
The app's own total adds every room up; the server prices only the one `room`.

**Backend needs:**
- Accept `rooms: [{ name, count }]` on `POST /bookings` (keep `room` for old app versions).
- Price the booking from that list (each room's nightly price × count × nights, guests shared out)
  so the server total matches what the guest saw. Until then the host may see a lower total.
- Show the rooms and counts to the host (dashboard, WhatsApp and email) as fields, not only as notes.
- Refuse a count above what the host has (see 2).

App code: `src/lib/bookingForm.ts` (`bookingBody`, `pickedRooms`, `roomsNote`, `bookingTotal`).

## 2. How many of each room a host has

**App now:** a guest can book at most `count` of a room. Listings have no such field, so every
room counts as 1, which means a guest can never book two of the same room type.

**Backend needs:**
- A `count` (number of identical rooms, 1–50) on each room in the listing, in the host's listing
  editor and in the listing API.
- Later: availability per room type and date, so two guests cannot book the last room.

App code: `src/lib/roomFit.ts` (`roomUnits`).

## 3. Number of persons in the Car & Driver search

**App now:** the search has a Persons picker (1–20), but only the type, date and route go to
`GET /listings`; persons is not sent, so a 2-seat car can show for 12 people.

**Backend needs:** a `seats` (or `persons`) filter on the driver search, matched against the
vehicle's seats. The app will then send it.

App code: `app/category/[type].tsx` (`ask`).

## 4. Data the redesigned listing page shows

The listing page now has, for each listing:
- **A photo carousel and a Photos section:** needs several images per listing (`images`). Many
  live listings have only one.
- **Room photos:** each room's own photos (`rooms[].photos`), shown as thumbnails on Review your
  booking.
- **A map before the host:** needs `latitude` and `longitude`. Listings without them show no map.
- **The host's languages as pills:** reads `extras.languages`; when it is empty the app shows
  "Nepali, Hindi, English" as a default. The host profile should save the languages so the
  default can go.
- **The host's photo (Meet your host):** reads `extras.host_avatar`, else the account photo.

**Backend needs:** make sure these fields come back in the listing API, and nudge hosts to fill
them (more photos, a map pin, room photos, languages).

## 5. Audio guide beside the listing name

**App now:** the play button reads the listing description aloud with the phone's text-to-speech.

**Optional:** if listings get a recorded audio file (`audio_url`), the app can play that instead.

## Not for the backend

- **Sample homestays** (`src/data/sampleListings.ts`: photos, rooms and map pins) are only for
  the preview without a server. They never reach the live app.
- **Dark mode colours, buttons, frames, the About page quote:** app-only, nothing to do.
