import type { ListingDTO } from '@/api/types';
import { itemInterests } from '@/data/recommendations';

/**
 * Trip planner: turns a stay, dates, party and interests into a day-by-day itinerary.
 *
 * Deliberately a pure function of its inputs — no network, no clock, no randomness — so the same
 * request always gives the same plan, a plan can be rebuilt after a swap, and it is testable. The
 * live catalogue only *enriches* the plan (real ratings, a listing to open, a driver to call); a
 * built-in gazetteer of Darjeeling's well-known sights means the planner still works with no
 * backend, and when a spot has no map pin.
 *
 * Distances are straight-line (haversine) scaled by a road factor, and times assume hill-road
 * speeds. They are for sequencing and expectation-setting, not turn-by-turn navigation: the
 * "Directions" actions hand off to a maps app for that. Gazetteer coordinates are approximate for
 * the same reason.
 */

/* ── Types ───────────────────────────────────────────────────────────────── */

export type Pace = 'relaxed' | 'balanced' | 'packed';
export type Slot = 'sunrise' | 'morning' | 'midday' | 'afternoon' | 'evening';
export type InterestId = 'nature' | 'food' | 'treks' | 'culture' | 'photo' | 'shopping';

export type LatLng = { lat: number; lng: number };

/** Something that can be put on a day: a gazetteer sight, optionally tied to a live listing. */
export type Candidate = LatLng & {
  id: string;
  name: string;
  area: string;
  interests: InterestId[];
  /** Slots this place is actually good in, best first. */
  slots: Slot[];
  durationMin: number;
  note: string;
  /** Strenuous or very early: left out for small children on a relaxed trip. */
  demanding?: boolean;
  /** A meal stop rather than a sight. */
  meal?: boolean;
  /** The backend listing to open for details, when this place exists there. */
  listingId?: string;
  rating?: number;
  reviews?: number;
};

export type PlanStop = {
  id: string;
  name: string;
  area: string;
  note: string;
  slot: Slot;
  /** 24-hour "HH:MM". */
  start: string;
  durationMin: number;
  lat: number;
  lng: number;
  meal: boolean;
  listingId?: string;
  /** Road distance and time from the previous stop (or the stay, for the first). */
  legKm: number;
  legMin: number;
  /** Walk when it is short enough to be pleasanter than a cab. */
  legMode: 'walk' | 'cab';
};

export type PlanDay = {
  index: number;
  /** ISO date this day falls on. */
  date: string;
  title: string;
  stops: PlanStop[];
  /** Cab kilometres and minutes in the day, including the run back to the stay. */
  cabKm: number;
  driveMin: number;
  needsCab: boolean;
};

export type PlanDriver = {
  listingId: string;
  name: string;
  /** The driver's own day rate in rupees, 0 when unknown. */
  dayRate: number;
  rating: number | null;
};

export type PlanInput = {
  /** The stay the plan is built around; null plans around central Darjeeling. */
  stay: { id: string; title: string; lat: number | null; lng: number | null } | null;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  pace: Pace;
  interests: InterestId[];
  /** Candidate ids the traveller has swapped out. */
  excluded: string[];
  /** Listing ids to favour — what they have saved. */
  savedIds: string[];
};

export type TripPlan = {
  id: string;
  createdAt: number;
  input: PlanInput;
  title: string;
  base: LatLng & { name: string };
  days: PlanDay[];
  driver: PlanDriver | null;
  cabDays: number;
  /** Rough cab spend for the whole trip, paid to the driver directly. */
  cabEstimate: number;
  seasonTip: string;
};

/* ── Gazetteer ───────────────────────────────────────────────────────────── */

/** Chowrasta / Mall Road — the centre of town, and the default base. */
export const TOWN_CENTRE: LatLng = { lat: 27.0424, lng: 88.2635 };

export const GAZETTEER: Candidate[] = [
  {
    id: 'g-tiger-hill',
    name: 'Tiger Hill sunrise',
    area: 'Ghoom',
    lat: 26.9873,
    lng: 88.2838,
    interests: ['photo', 'treks', 'nature'],
    slots: ['sunrise'],
    durationMin: 90,
    note: 'Kanchenjunga turns gold at first light. Leave around 3:45 AM and carry a jacket.',
    demanding: true,
  },
  {
    id: 'g-batasia',
    name: 'Batasia Loop & War Memorial',
    area: 'Ghoom',
    lat: 27.0113,
    lng: 88.2584,
    interests: ['photo', 'culture'],
    slots: ['morning', 'afternoon'],
    durationMin: 60,
    note: 'Where the toy train loops around a garden, with the range behind it.',
  },
  {
    id: 'g-ghoom-monastery',
    name: 'Ghum (Yiga Choeling) Monastery',
    area: 'Ghoom',
    lat: 26.9996,
    lng: 88.2536,
    interests: ['culture', 'photo'],
    slots: ['morning', 'midday'],
    durationMin: 45,
    note: 'A 1875 Tibetan Buddhist monastery with a large Maitreya statue.',
  },
  {
    id: 'g-toy-train',
    name: 'Toy train joy ride',
    area: 'Darjeeling station',
    lat: 27.0412,
    lng: 88.266,
    interests: ['culture', 'photo'],
    slots: ['morning', 'midday'],
    durationMin: 120,
    note: 'The UNESCO-listed steam run to Ghum and back. Book the seat at the station counter.',
  },
  {
    id: 'g-peace-pagoda',
    name: 'Japanese Peace Pagoda',
    area: 'Jalapahar',
    lat: 27.0227,
    lng: 88.2583,
    interests: ['culture', 'photo'],
    slots: ['morning', 'afternoon'],
    durationMin: 60,
    note: 'Quiet white stupa with views over the town and the snow range.',
  },
  {
    id: 'g-hmi-zoo',
    name: 'Mountaineering Institute & Zoo',
    area: 'Birch Hill',
    lat: 27.0156,
    lng: 88.2541,
    interests: ['nature', 'treks', 'culture'],
    slots: ['morning', 'midday'],
    durationMin: 150,
    note: 'Tenzing Norgay’s museum, the Everest gallery and the red pandas next door.',
  },
  {
    id: 'g-tea-estate',
    name: 'Happy Valley tea estate walk',
    area: 'Happy Valley',
    lat: 27.0559,
    lng: 88.2654,
    interests: ['nature', 'photo', 'shopping'],
    slots: ['morning', 'afternoon'],
    durationMin: 90,
    note: 'Watch the factory and taste a first-flush brew straight off the line.',
  },
  {
    id: 'g-ropeway',
    name: 'Darjeeling Ropeway',
    area: 'North Point',
    lat: 27.0565,
    lng: 88.2583,
    interests: ['photo', 'nature'],
    slots: ['morning', 'afternoon'],
    durationMin: 75,
    note: 'A cable car over the tea terraces and forest to the valley floor.',
  },
  {
    id: 'g-observatory-hill',
    name: 'Observatory Hill & Mahakal Temple',
    area: 'Chowrasta',
    lat: 27.0437,
    lng: 88.2623,
    interests: ['culture', 'photo'],
    slots: ['morning', 'evening'],
    durationMin: 60,
    note: 'A short climb above the Mall to a shrine shared by Hindus and Buddhists.',
  },
  {
    id: 'g-botanical',
    name: 'Lloyd Botanical Garden',
    area: 'Lloyd Road',
    lat: 27.0434,
    lng: 88.2592,
    interests: ['nature', 'photo'],
    slots: ['morning', 'afternoon'],
    durationMin: 75,
    note: 'Orchids, rhododendrons and Himalayan flora in a hillside garden.',
  },
  {
    id: 'g-refugee-centre',
    name: 'Tibetan Refugee Self Help Centre',
    area: 'Lebong Cart Road',
    lat: 27.0305,
    lng: 88.2509,
    interests: ['shopping', 'culture'],
    slots: ['morning', 'afternoon'],
    durationMin: 75,
    note: 'Carpets, woodwork and woollens made on site. Closed Sundays.',
  },
  {
    id: 'g-rock-garden',
    name: 'Rock Garden & Ganga Maya Park',
    area: 'Chunnu Falls',
    lat: 27.016,
    lng: 88.231,
    interests: ['nature', 'photo'],
    slots: ['morning', 'midday'],
    durationMin: 120,
    note: 'Terraced gardens and a waterfall on the way out of town.',
  },
  {
    id: 'g-senchal',
    name: 'Senchal Lake & forest walk',
    area: 'Senchal',
    lat: 26.9944,
    lng: 88.2701,
    interests: ['nature', 'treks'],
    slots: ['morning'],
    durationMin: 150,
    note: 'Misty forest and birdlife around the lakes that supply the town’s water.',
    demanding: true,
  },
  {
    id: 'g-chowrasta',
    name: 'Chowrasta & Mall Road stroll',
    area: 'Chowrasta',
    lat: 27.0424,
    lng: 88.2635,
    interests: ['shopping', 'photo', 'culture'],
    slots: ['afternoon', 'evening'],
    durationMin: 90,
    note: 'The town’s open square — handicrafts, tea shops and the evening crowd.',
  },
  {
    id: 'g-nathmulls',
    name: 'Nathmull’s Tea Room',
    area: 'Chowrasta',
    lat: 27.0419,
    lng: 88.2641,
    interests: ['shopping', 'food'],
    slots: ['afternoon', 'evening'],
    durationMin: 45,
    note: 'Estate teas, tasting flights and gift tins.',
  },
  {
    id: 'g-glenarys',
    name: 'Glenary’s Bakery & Café',
    area: 'Nehru Road',
    lat: 27.0427,
    lng: 88.2634,
    interests: ['food'],
    slots: ['midday', 'afternoon', 'evening'],
    durationMin: 60,
    note: 'Tea, cakes and a grill room that has been serving since 1885.',
    meal: true,
  },
  {
    id: 'g-kunga',
    name: 'Kunga Restaurant',
    area: 'Chowrasta',
    lat: 27.043,
    lng: 88.2632,
    interests: ['food'],
    slots: ['midday', 'evening'],
    durationMin: 60,
    note: 'Tibetan thukpa and shabhaley, cheap and good.',
    meal: true,
  },
  {
    id: 'g-momos',
    name: 'Momos at Hot Stimulating Café',
    area: 'Chowrasta',
    lat: 27.0421,
    lng: 88.2637,
    interests: ['food'],
    slots: ['midday', 'evening'],
    durationMin: 60,
    note: 'Steamed and fried momos with a roaring chilli sauce.',
    meal: true,
  },
];

/* ── Geometry ────────────────────────────────────────────────────────────── */

const EARTH_KM = 6371;
/** Hill roads wind: the road is roughly half again as long as the crow flies. */
const ROAD_FACTOR = 1.5;
/** Average cab speed on Darjeeling's roads, traffic and bends included. */
const CAB_KMH = 22;
const WALK_KMH = 4;
/** Under this a walk beats waiting for a cab. */
const WALK_MAX_KM = 0.8;
/** Used when no driver is listed to quote a day rate. Matches the rides screen's taxi band. */
export const FALLBACK_CAB_DAY = 2500;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in kilometres. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function roadKm(a: LatLng, b: LatLng): number {
  return haversineKm(a, b) * ROAD_FACTOR;
}

function leg(a: LatLng, b: LatLng): { km: number; min: number; mode: 'walk' | 'cab' } {
  const km = roadKm(a, b);
  const mode = km <= WALK_MAX_KM ? 'walk' : 'cab';
  const min = Math.max(1, Math.round((km / (mode === 'walk' ? WALK_KMH : CAB_KMH)) * 60));
  return { km: Math.round(km * 10) / 10, min, mode };
}

/* ── Dates & time ────────────────────────────────────────────────────────── */

function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function toISO(d: Date): string {
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
}

/** How many calendar days the trip covers: nights + 1, between 1 and 7. */
export function tripDayCount(checkIn: string, checkOut: string): number {
  const nights = Math.round((parseISO(checkOut).getTime() - parseISO(checkIn).getTime()) / 86_400_000);
  return Math.min(7, Math.max(1, nights + 1));
}

const fmt = (minutes: number) =>
  `${`${Math.floor(minutes / 60)}`.padStart(2, '0')}:${`${minutes % 60}`.padStart(2, '0')}`;

/** "09:30" → "9:30 AM" for display. */
export function clock12(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${`${m}`.padStart(2, '0')} ${suffix}`;
}

/** Earliest sensible start for each slot, in minutes from midnight. */
const SLOT_START: Record<Slot, number> = {
  sunrise: 5 * 60 + 15,
  morning: 9 * 60,
  midday: 12 * 60 + 30,
  afternoon: 14 * 60 + 30,
  evening: 17 * 60,
};
const SLOT_ORDER: Slot[] = ['sunrise', 'morning', 'midday', 'afternoon', 'evening'];

/* ── Season ──────────────────────────────────────────────────────────────── */

/** What the month means for views, rain and packing — one honest sentence. */
export function seasonTip(checkIn: string): string {
  const month = parseISO(checkIn).getMonth() + 1;
  if (month === 10 || month === 11) {
    return 'Oct–Nov has the clearest mountain views, so keep the sunrise stops. It gets cold by evening.';
  }
  if (month === 12 || month === 1 || month === 2) {
    return 'Winter: cold mornings, frequent frost and sometimes snow. Start sunrise trips warm and expect early dusk.';
  }
  if (month >= 3 && month <= 5) {
    return 'Spring brings rhododendrons and good views, with pleasant days. Book popular stays early.';
  }
  return 'Monsoon: heavy rain and landslide delays are common. Keep slack in the day and check road status before long drives.';
}

/* ── Catalogue → candidates ──────────────────────────────────────────────── */

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’']/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** A gazetteer entry whose name and the listing's title name the same place. */
function matchGazetteer(title: string): Candidate | undefined {
  const t = norm(title);
  if (!t) return undefined;
  return GAZETTEER.find((g) => {
    const name = norm(g.name);
    // The distinctive leading words ("tiger hill", "batasia loop", "peace pagoda").
    const key = name.split(' ').slice(0, 2).join(' ');
    return t.includes(key) || name.includes(t);
  });
}

const hasPin = (l: ListingDTO) =>
  typeof l.latitude === 'number' && typeof l.longitude === 'number';

/**
 * The places a plan can draw on: the gazetteer, enriched by whatever the backend lists.
 *
 * A live listing that names a gazetteer sight attaches to it (so the stop opens the real listing
 * and carries its rating). A live listing that is new to us is added if it has a pin, since
 * without one it cannot be sequenced. Everything else is left to the gazetteer.
 */
export function buildCandidates(listings: ListingDTO[]): Candidate[] {
  const byId = new Map<string, Candidate>(GAZETTEER.map((g) => [g.id, { ...g }]));
  const extra: Candidate[] = [];

  for (const item of listings) {
    if (!['spot', 'biodiversity', 'cafe', 'event', 'shop'].includes(String(item.type))) continue;
    const known = matchGazetteer(item.title);
    if (known) {
      const entry = byId.get(known.id);
      if (entry) {
        entry.listingId = item.id;
        entry.rating = item.rating || undefined;
        entry.reviews = item.review_count || undefined;
        if (hasPin(item)) {
          entry.lat = item.latitude as number;
          entry.lng = item.longitude as number;
        }
      }
      continue;
    }
    if (!hasPin(item)) continue;

    const interests = itemInterests(item) as InterestId[];
    const meal = item.type === 'cafe';
    extra.push({
      id: `l-${item.id}`,
      name: item.title,
      area: item.location || 'Darjeeling',
      lat: item.latitude as number,
      lng: item.longitude as number,
      interests: interests.length ? interests : meal ? ['food'] : ['photo'],
      slots: meal ? ['midday', 'afternoon', 'evening'] : ['morning', 'afternoon'],
      durationMin: meal ? 60 : 75,
      note: item.description ? item.description.slice(0, 140) : '',
      meal,
      listingId: item.id,
      rating: item.rating || undefined,
      reviews: item.review_count || undefined,
    });
  }
  return [...byId.values(), ...extra];
}

/** The best driver to suggest: verified-looking and well rated, with a quotable day rate. */
export function pickDriver(drivers: ListingDTO[]): PlanDriver | null {
  const ranked = drivers
    .filter((d) => d.type === 'driver')
    .sort(
      (a, b) =>
        Number(b.provider_verified) - Number(a.provider_verified) ||
        (b.rating || 0) - (a.rating || 0) ||
        (b.review_count || 0) - (a.review_count || 0),
    );
  const best = ranked[0];
  if (!best) return null;
  return {
    listingId: best.id,
    name: best.title,
    dayRate: best.price > 0 ? best.price : 0,
    rating: best.rating || null,
  };
}

/* ── Planner ─────────────────────────────────────────────────────────────── */

const SIGHTS_PER_FULL_DAY: Record<Pace, number> = { relaxed: 2, balanced: 3, packed: 4 };

function score(c: Candidate, input: PlanInput, base: LatLng): number {
  let s = 1;
  for (const i of c.interests) if (input.interests.includes(i)) s += 3;
  if (c.rating) s += (c.rating - 3) * 0.8;
  if (c.listingId && input.savedIds.includes(c.listingId)) s += 2;
  // Closer places make for gentler days, but never outweigh what the traveller asked for.
  s -= Math.min(2, roadKm(base, c) * 0.08);
  // A party with young children on a relaxed trip skips the 4 AM and the long forest walks.
  if (c.demanding && input.pace === 'relaxed' && input.children > 0) s -= 100;
  return s;
}

/**
 * Builds one day from the stops chosen for it: places them in the slot they suit best, orders
 * them by the day's clock, and times each from the previous stop's end plus the leg to it.
 */
function buildDay(
  picked: { c: Candidate; slot: Slot }[],
  index: number,
  date: string,
  base: LatLng,
  title: string,
  firstStartMin: number,
): PlanDay {
  const ordered = [...picked].sort(
    (a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot),
  );

  const stops: PlanStop[] = [];
  let cursor = base;
  let clock = firstStartMin;
  let cabKm = 0;
  let driveMin = 0;

  for (const { c, slot } of ordered) {
    const l = leg(cursor, c);
    const earliest = Math.max(SLOT_START[slot], clock + l.min);
    stops.push({
      id: c.id,
      name: c.name,
      area: c.area,
      note: c.note,
      slot,
      start: fmt(earliest),
      durationMin: c.durationMin,
      lat: c.lat,
      lng: c.lng,
      meal: !!c.meal,
      listingId: c.listingId,
      legKm: l.km,
      legMin: l.min,
      legMode: l.mode,
    });
    if (l.mode === 'cab') {
      cabKm += l.km;
      driveMin += l.min;
    }
    clock = earliest + c.durationMin;
    cursor = c;
  }

  // The run home at the end of the day is cab time too, when it is far enough to need one.
  if (stops.length > 0) {
    const home = leg(cursor, base);
    if (home.mode === 'cab') {
      cabKm += home.km;
      driveMin += home.min;
    }
  }

  return {
    index,
    date,
    title,
    stops,
    cabKm: Math.round(cabKm * 10) / 10,
    driveMin,
    needsCab: cabKm > 0,
  };
}

export function buildPlan(
  input: PlanInput,
  candidates: Candidate[],
  driver: PlanDriver | null,
  meta: { id: string; createdAt: number },
): TripPlan {
  const hasStayPin =
    input.stay && typeof input.stay.lat === 'number' && typeof input.stay.lng === 'number';
  const base: LatLng & { name: string } = hasStayPin
    ? { lat: input.stay!.lat as number, lng: input.stay!.lng as number, name: input.stay!.title }
    : { ...TOWN_CENTRE, name: input.stay?.title ?? 'Chowrasta, Darjeeling' };

  const dayCount = tripDayCount(input.checkIn, input.checkOut);
  const start = parseISO(input.checkIn);
  const pool = candidates.filter((c) => !input.excluded.includes(c.id));
  const sights = pool.filter((c) => !c.meal);
  const meals = pool.filter((c) => c.meal);

  const scoreOf = new Map(pool.map((c) => [c.id, score(c, input, base)]));
  const used = new Set<string>();
  const days: PlanDay[] = [];

  const takeBest = (
    from: Candidate[],
    slot: Slot,
    near: LatLng,
    want: (c: Candidate) => boolean = () => true,
  ): Candidate | null => {
    let best: Candidate | null = null;
    let bestScore = -Infinity;
    for (const c of from) {
      if (used.has(c.id) || !c.slots.includes(slot) || !want(c)) continue;
      // Within a day, prefer what is near the last stop so the route does not zig-zag.
      const sc = (scoreOf.get(c.id) ?? 0) - roadKm(near, c) * 0.25;
      if (sc > bestScore) {
        best = c;
        bestScore = sc;
      }
    }
    // A hard "no" (the small-children penalty) is not a candidate at all.
    if (best && (scoreOf.get(best.id) ?? 0) < -50) return null;
    return best;
  };

  for (let d = 0; d < dayCount; d += 1) {
    const date = toISO(new Date(start.getFullYear(), start.getMonth(), start.getDate() + d));
    const arrival = d === 0 && dayCount > 1;
    const departure = d === dayCount - 1 && dayCount > 1;

    // How much the day can hold. Arrival day starts after a journey; departure ends before one.
    let sightCount = SIGHTS_PER_FULL_DAY[input.pace];
    if (arrival) sightCount = Math.max(1, sightCount - 1);
    if (departure) sightCount = input.pace === 'packed' ? 2 : 1;
    if (dayCount === 1) sightCount = SIGHTS_PER_FULL_DAY[input.pace];

    let slotPlan: Slot[];
    if (arrival) slotPlan = ['afternoon', 'evening', 'morning', 'midday'];
    else if (departure) slotPlan = ['morning', 'midday'];
    else slotPlan = ['sunrise', 'morning', 'afternoon', 'evening', 'midday'];

    const picked: { c: Candidate; slot: Slot }[] = [];
    let near: LatLng = base;

    // The sunrise run belongs to the first full day — the headline thing people come for.
    const wantsSunrise =
      !arrival &&
      !departure &&
      !days.some((day) => day.stops.some((s) => s.slot === 'sunrise')) &&
      (input.interests.some((i) => i === 'photo' || i === 'treks' || i === 'nature') ||
        input.interests.length === 0);

    if (wantsSunrise) {
      const c = takeBest(sights, 'sunrise', base);
      if (c) {
        picked.push({ c, slot: 'sunrise' });
        used.add(c.id);
        near = c;
      }
    }

    for (const slot of slotPlan) {
      if (picked.filter((p) => !p.c.meal).length >= sightCount) break;
      if (slot === 'sunrise') continue;
      const c = takeBest(sights, slot, near);
      if (c) {
        picked.push({ c, slot });
        used.add(c.id);
        near = c;
      }
    }

    // One proper meal a day, at midday, in the cluster the day has already landed in.
    const lunch = takeBest(meals, 'midday', near);
    if (lunch && !departure) {
      picked.push({ c: lunch, slot: 'midday' });
      used.add(lunch.id);
    }

    // Longer, fuller days start with whatever time the first slot allows; the arrival day waits
    // for the afternoon.
    const title = arrival
      ? 'Arrive & settle in'
      : departure
        ? 'Last look & departure'
        : `Day ${d + 1}`;
    days.push(buildDay(picked, d + 1, date, base, title, arrival ? 13 * 60 : 4 * 60));
  }

  // Name each full day for what is actually on it.
  days.forEach((day) => {
    if (day.title.startsWith('Day ')) {
      const first = day.stops.find((s) => !s.meal);
      if (first) day.title = `Day ${day.index} · ${first.area}`;
    }
  });

  const cabDays = days.filter((d) => d.needsCab).length;
  const rate = driver && driver.dayRate > 0 ? driver.dayRate : FALLBACK_CAB_DAY;

  return {
    id: meta.id,
    createdAt: meta.createdAt,
    input,
    title: input.stay ? `Trip from ${input.stay.title}` : 'Darjeeling trip',
    base,
    days,
    driver,
    cabDays,
    cabEstimate: cabDays * rate,
    seasonTip: seasonTip(input.checkIn),
  };
}

/* ── Output helpers ──────────────────────────────────────────────────────── */

/** Total stops that are sights, not meals. */
export function sightCount(plan: TripPlan): number {
  return plan.days.reduce((n, d) => n + d.stops.filter((s) => !s.meal).length, 0);
}

/** A Google Maps directions URL for one day: stay → every stop → stay. */
export function dayRouteUrl(plan: TripPlan, day: PlanDay): string | null {
  if (day.stops.length === 0) return null;
  const pt = (p: LatLng) => `${p.lat},${p.lng}`;
  const last = day.stops[day.stops.length - 1];
  const middle = day.stops.slice(0, -1).map(pt).join('|');
  const params = [
    'api=1',
    `origin=${encodeURIComponent(pt(plan.base))}`,
    `destination=${encodeURIComponent(pt(last))}`,
    middle ? `waypoints=${encodeURIComponent(middle)}` : '',
    'travelmode=driving',
  ].filter(Boolean);
  return `https://www.google.com/maps/dir/?${params.join('&')}`;
}

/** The plan as plain text, for sharing with a travel companion or a driver. */
export function planAsText(plan: TripPlan): string {
  const lines: string[] = [plan.title, `Staying: ${plan.base.name}`, ''];
  for (const day of plan.days) {
    lines.push(`${day.title} — ${parseISO(day.date).toDateString()}`);
    for (const s of day.stops) {
      lines.push(`  ${clock12(s.start)}  ${s.name} (${s.area})`);
    }
    lines.push('');
  }
  if (plan.driver) lines.push(`Suggested driver: ${plan.driver.name}`);
  lines.push('Planned with aangan');
  return lines.join('\n');
}
