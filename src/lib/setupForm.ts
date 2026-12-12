/**
 * The host sign-up wizard's rules and payload, kept out of the screens so they can be tested
 * without rendering them. They are the website's (frontend/src/components/provider/onboard/wizard/
 * useHostWizard.ts, lib/roomFit.ts, lib/contentRules.ts, lib/hostFormChecks.ts, lib/places.ts),
 * which mirror what the server accepts (backend lib/contentRules.ts, lib/hostProfile.ts).
 */

/* ── Where a host can list ───────────────────────────────────────────────── */

/**
 * India, as a box: a host may pin a listing anywhere in it (pan-India listings). The same box as
 * the server's inListingRegion (backend lib/mapsLink.ts) and the website's lib/places.ts.
 */
export const LISTING_REGION = { minLat: 6.4, maxLat: 37.2, minLng: 68.0, maxLng: 97.5 } as const;

export function inListingRegion(pin: { latitude: number; longitude: number }): boolean {
  return (
    Number.isFinite(pin.latitude) &&
    Number.isFinite(pin.longitude) &&
    pin.latitude >= LISTING_REGION.minLat &&
    pin.latitude <= LISTING_REGION.maxLat &&
    pin.longitude >= LISTING_REGION.minLng &&
    pin.longitude <= LISTING_REGION.maxLng
  );
}

/* ── Names ───────────────────────────────────────────────────────────────── */

/** Trims, joins runs of spaces, and drops a space before a comma or full stop ("Dali , Darjeeling"). */
export function tidyText(value: string): string {
  return value.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
}

// Runs that no English or Indian name contains (so not "erty", which is in "Liberty").
const KEYBOARD_RUNS = ['qwer', 'asdf', 'sdfg', 'dfgh', 'fghj', 'ghjk', 'hjkl', 'zxcv', 'xcvb', 'cvbn', 'vbnm'];

/** True for text that is plainly keyboard-mash rather than words. Only judges plain A–Z words. */
export function looksLikeGibberish(value: string): boolean {
  const words = value.toLowerCase().split(/[\s,.\-/&']+/).filter(Boolean);
  const latin = words.filter((w) => /^[a-z]+$/.test(w));
  const mash = (w: string) => {
    if (w.length < 4) return false;
    if (KEYBOARD_RUNS.some((run) => w.includes(run))) return true;
    if (w.length >= 6 && /^(.{2,4})\1+$/.test(w)) return true;
    if (w.length >= 6 && !/[aeiouy]/.test(w)) return true;
    return false;
  };
  const judged = latin.filter((w) => w.length >= 4);
  return judged.length > 0 && judged.every(mash);
}

export type NameProblem = 'empty' | 'long' | 'short' | 'mash';

/** What is wrong with a public name or place, or null when the server will take it. */
export function nameProblem(value: string, max: number): NameProblem | null {
  const tidy = tidyText(value || '');
  if (!tidy) return 'empty';
  if (tidy.length > max) return 'long';
  const letters = (tidy.match(/\p{L}/gu) || []).length;
  if (tidy.length < 3 || letters < 2) return 'short';
  if (looksLikeGibberish(tidy)) return 'mash';
  return null;
}

/** The longest business name the server takes (checkNameLike 'Business name', 120). */
export const NAME_MAX = 120;

/* ── Prices ──────────────────────────────────────────────────────────────── */

export const MIN_PRICE = 100;
/** The most any one price can be, in whole rupees (backend lib/priceCap.ts). */
export const MAX_PRICE = 50000;

/** Keeps only digits and holds a typed price at MAX_PRICE, for price inputs that store text. */
export function capPrice(raw: string): string {
  const d = (raw || '').replace(/[^\d]/g, '');
  return d && Number(d) > MAX_PRICE ? String(MAX_PRICE) : d;
}

/* ── What the wizard asks ────────────────────────────────────────────────── */

export type HostType = 'homestay' | 'driver' | 'guide' | 'cafe' | 'shop';

const isFood = (role: string | null | undefined) => role === 'cafe' || role === 'shop';

/** Price chips per type (the prototype's PRESET); a new driver's or guide's price is the middle one. */
export const PRESETS: Partial<Record<HostType, number[]>> = {
  homestay: [500, 800, 1000, 1500, 2000],
  driver: [2000, 2500, 3000, 3500, 4000],
  guide: [800, 1000, 1200, 1500, 2000],
};

/** The price a new driver or guide starts with ('' for the others). */
export const defaultPrice = (role: string): string => String(PRESETS[role as HostType]?.[2] ?? '');

/** "What do you give?" ready-made chips per type, in the website's order (ob.wz.fo.*). */
export const OFFERS: Record<HostType, string[]> = {
  homestay: ['stays_0', 'stays_1', 'stays_2', 'stays_3', 'stays_4'],
  // A driver picks one car type (with its seats) from a dropdown.
  driver: ['car_hatch', 'car_sedan', 'car_suv', 'car_muv', 'car_jeep', 'car_traveller'],
  guide: ['guides_0', 'guides_1', 'guides_2', 'guides_3'],
  cafe: ['food_0', 'food_1', 'cafe_0', 'cafe_1', 'cafe_2'],
  shop: ['shop_0', 'shop_1', 'shop_2', 'shop_3'],
};
export const offersFor = (role: string): string[] => OFFERS[role as HostType] ?? [];

/** "Add your own" on the What do you give? step: at most this many, each this long. */
export const MAX_OWN_OFFERS = 8;
export const MAX_OWN_OFFER_LEN = 40;

/**
 * Adds a host's own offer: tidied, cut to length, and skipped when empty or already there (as a
 * ready-made chip's label or one typed before). `label` gives a ready-made chip's words.
 */
export function addOwnOffer(offers: string[], text: string, keys: string[], label: (k: string) => string): string[] {
  const v = text.trim().replace(/\s+/g, ' ').slice(0, MAX_OWN_OFFER_LEN);
  if (!v) return offers;
  const lower = v.toLowerCase();
  if (keys.some((k) => label(k).toLowerCase() === lower)) return offers;
  if (offers.some((o) => o.toLowerCase() === lower)) return offers;
  return [...offers, v];
}

/** The ticked ready-made chips (as words) first, then anything the host typed in themselves. */
export function offerLabels(role: string, offers: string[], label: (k: string) => string): string[] {
  const keys = offersFor(role);
  return [...keys.filter((k) => offers.includes(k)).map(label), ...offers.filter((o) => !keys.includes(o))];
}

/** What a shop prices its goods by (backend GOODS_UNITS). */
export const SHOP_UNITS = ['item', 'piece', 'kg', 'gram', 'litre', 'pack', 'dozen'] as const;
/** Most items a shop can list (backend MAX_GOODS). */
export const MAX_GOODS = 10;
/** Quick-add dishes on a café's menu step. Shops get none: they sell anything. */
/** Quick-add dishes with a typical hill-cafe price (rupees), filled in when tapped and editable after. */
export const QUICK_DISHES: { name: string; price: number }[] = [
  { name: 'Veg momos', price: 80 },
  { name: 'Chicken momos', price: 120 },
  { name: 'Thukpa', price: 120 },
  { name: 'Dal bhat thali', price: 150 },
  { name: 'Darjeeling tea', price: 30 },
  { name: 'Chicken curry with rice', price: 200 },
  { name: 'Egg chowmein', price: 100 },
  { name: 'Churpee soup', price: 90 },
  { name: 'Sel roti and aloo dum', price: 70 },
  { name: 'Butter tea', price: 40 },
  { name: 'Veg thali', price: 130 },
  { name: 'Aloo paratha', price: 60 },
  { name: 'Shaphaley', price: 90 },
  { name: 'Coffee', price: 50 },
];

/** Most photos the wizard takes; the first is the cover. */
export const MAX_PHOTOS = 8;

/*
 * The listing photos as the wizard keeps them: [cover, ...more]. The cover and the more photos are
 * separate slots, so the cover can be empty ('') while more photos are there, and removing the
 * cover never moves a more photo into its place. An empty cover is dropped when sending.
 */
const tidyPhotos = (p: string[]) => (p.length === 1 && !p[0] ? [] : p);
/** Put `url` in the cover slot, keeping the more photos. */
export const withCover = (prev: string[], url: string): string[] => [url, ...prev.slice(1)];
/** Add `url` to the more photos (up to the cap), keeping the cover slot, empty or not. */
export const withMorePhoto = (prev: string[], url: string): string[] =>
  prev.length >= MAX_PHOTOS ? prev : [prev[0] ?? '', ...prev.slice(1), url];
/** Empty the cover slot; the more photos stay where they are. */
export const withoutCover = (prev: string[]): string[] => tidyPhotos(['', ...prev.slice(1)]);
/** Remove the i-th more photo (0 = the first after the cover). */
export const withoutMorePhoto = (prev: string[], i: number): string[] => tidyPhotos(prev.filter((_, j) => j !== i + 1));

/**
 * Photos a host needs before sending documents for approval (the Verified tick): 6 car photos;
 * 8 for a homestay, cafe or shop; guides have no minimum (backend missingMandatory).
 */
export function photoGoalFor(type: string | null | undefined): number {
  if (type === 'driver') return 6;
  if (type === 'homestay' || type === 'cafe' || type === 'shop') return 8;
  return 0;
}

/* ── Rooms ───────────────────────────────────────────────────────────────── */

/**
 * A homestay room as the wizard holds it: one price a night for the whole room, or per person a
 * night with `perPerson`; the guests it sleeps; up to two more on an extra mattress (each paying
 * `extraPrice` a night, empty = free); and what it has, each optional.
 */
export type WizRoom = {
  name: string;
  price: string;
  perPerson?: boolean;
  occ?: string;
  extra?: number;
  extraPrice?: string;
  bed?: string;
  bath?: string;
  food?: string;
  /** Up to MAX_ROOM_PHOTOS; the first is the cover. */
  photos?: string[];
  /** A saved room the host let outside the app (shown as full); only the listing editor sets it. */
  available?: boolean;
};

/** A café dish or a shop item. `unit` is a shop's (per kg, per pack...); a café's is always per plate. */
/** A dish or an item: its first photo, and a second one (a cafe's dish takes up to two). */
export type WizDish = { name: string; price: string; photo?: string; photo2?: string; unit?: string };

/** The room a homestay starts with. */
export const firstRoom = (name: string): WizRoom => ({ name, price: '1500', occ: '2' });
/** A room added with "Add a room". */
export const newRoom = (): WizRoom => ({ name: '', price: '', occ: '2' });

export const ROOM_BEDS = ['double', 'twin', 'single', 'family'] as const;
export const ROOM_BATHS = ['attached', 'shared'] as const;
export const ROOM_FOODS = ['none', 'breakfast', 'all'] as const;
/** Most photos one room can have (backend MAX_ROOM_PHOTOS). */
export const MAX_ROOM_PHOTOS = 4;

/** A listed room (the server's shape): `occ`, `extra_beds`, `extra_bed_price`, `per_person`... */
export type ListedRoom = {
  name: string;
  price: number;
  unit: 'night';
  per_person?: true;
  occ?: number;
  extra_beds?: number;
  extra_bed_price?: number;
  bed?: string;
  bath?: string;
  food?: string;
  photos?: string[];
  photo?: string;
};

/**
 * How many a room sleeps and takes, the server's roomFit (backend lib/bookingDetails.ts): `occ`
 * people, plus +1/+2 on an extra mattress only when it says what it sleeps.
 */
export function roomFit(r: { occ?: unknown; extra_beds?: unknown; extra_bed_price?: unknown } | null | undefined) {
  const n = Number(r?.occ);
  const occ = Number.isInteger(n) && n > 0 ? n : null;
  const extraBeds = occ ? Math.min(2, Math.max(0, Math.floor(Number(r?.extra_beds)) || 0)) : 0;
  const extraBedPrice = extraBeds ? Math.max(0, Math.floor(Number(r?.extra_bed_price)) || 0) : 0;
  return { occ, extraBeds, extraBedPrice, max: occ ? occ + extraBeds : null };
}

/**
 * The home's guest occupancy from its rooms: every named room's people plus its extra mattresses,
 * at most 100. 0 unless every named room says what it sleeps.
 */
export function roomsCapacity(rooms: { name?: unknown; occ?: unknown; extra_beds?: unknown }[] | undefined): number {
  const named = (Array.isArray(rooms) ? rooms : []).filter((r) => r && String(r.name || '').trim());
  if (!named.length || named.some((r) => !roomFit(r).max)) return 0;
  return Math.min(100, named.reduce((n, r) => n + (roomFit(r).max || 0), 0));
}

/** The string-key suffixes for what a room has, in the order a traveller reads them. */
export function roomSpecs(r: { bed?: string; bath?: string; food?: string }): { kind: 'bed' | 'bath' | 'food'; value: string }[] {
  const out: { kind: 'bed' | 'bath' | 'food'; value: string }[] = [];
  if (r.bed && (ROOM_BEDS as readonly string[]).includes(r.bed)) out.push({ kind: 'bed', value: r.bed });
  if (r.bath && (ROOM_BATHS as readonly string[]).includes(r.bath)) out.push({ kind: 'bath', value: r.bath });
  if (r.food && (ROOM_FOODS as readonly string[]).includes(r.food)) out.push({ kind: 'food', value: r.food });
  return out;
}

/**
 * A homestay's rooms as they will be put up: priced rooms only, an unnamed one called "Room n"
 * (`unnamed(n)`). Each keeps what it sleeps, its extra mattress, what it has and its photos.
 */
export function listedRooms(rooms: WizRoom[], unnamed: (n: number) => string): ListedRoom[] {
  return rooms
    .map((r, k) => ({ ...r, name: r.name.trim() || unnamed(k + 1) }))
    .filter((r) => Number(r.price) > 0)
    .map((r) => {
      const occ = Math.min(20, Math.floor(Number(r.occ)) || 0);
      const extra = occ > 0 ? Math.min(2, Math.max(0, Number(r.extra) || 0)) : 0;
      const extraPrice = Math.floor(Number(r.extraPrice)) || 0;
      const photos = (r.photos ?? []).filter(Boolean);
      return {
        name: r.name,
        price: Math.floor(Number(r.price)),
        unit: 'night' as const,
        ...(r.perPerson ? { per_person: true as const } : {}),
        ...(occ > 0 ? { occ } : {}),
        ...(extra > 0 ? { extra_beds: extra, ...(extraPrice > 0 ? { extra_bed_price: extraPrice } : {}) } : {}),
        ...(r.bed ? { bed: r.bed } : {}),
        ...(r.bath ? { bath: r.bath } : {}),
        ...(r.food ? { food: r.food } : {}),
        ...(photos.length ? { photos: photos.slice(0, MAX_ROOM_PHOTOS), photo: photos[0] } : {}),
      };
    });
}

/* ── Checks per step ─────────────────────────────────────────────────────── */

/** What the wizard holds while it is being filled in. */
export type WizardAnswers = {
  role: string;
  agreed: boolean;
  pin: { latitude: number; longitude: number } | null;
  name: string;
  phone: string;
  /** A driver's or guide's day price. A homestay is priced by its rooms only. */
  price: string;
  rooms: WizRoom[];
  menu: WizDish[];
};

/**
 * Why a step cannot move on yet, as the problem's name ('' when it can). The screen turns each
 * into the website's words. The same order of checks as the website's `check()`.
 */
export type StepProblem =
  | ''
  | 'agree'
  | 'noPlace'
  | 'outside'
  | 'nameEmpty'
  | 'nameShort'
  | 'nameMash'
  | 'nameLong'
  | 'phone'
  | 'needRoom'
  | 'priceRange'
  | 'needSleeps'
  | 'noPrice'
  | 'needDish'
  | 'needItem';

export function stepProblem(step: string, a: WizardAnswers): StepProblem {
  switch (step) {
    case 'type':
      return a.agreed ? '' : 'agree';
    case 'place':
      if (!a.pin) return 'noPlace';
      return inListingRegion(a.pin) ? '' : 'outside';
    case 'name': {
      const problem = nameProblem(a.name, NAME_MAX);
      if (problem === 'empty') return 'nameEmpty';
      if (problem === 'short') return 'nameShort';
      if (problem === 'mash') return 'nameMash';
      if (problem === 'long') return 'nameLong';
      return isValidPhone(a.phone) ? '' : 'phone';
    }
    case 'price': {
      if (a.role === 'homestay') {
        const ok = a.rooms.filter((r) => Number(r.price) > 0);
        if (!ok.length) return 'needRoom';
        if (ok.some((r) => Number(r.price) < MIN_PRICE || Number(r.price) > MAX_PRICE)) return 'priceRange';
        if (ok.some((r) => !(Number(r.occ) >= 1))) return 'needSleeps';
        if (ok.some((r) => Number(r.extraPrice) > MAX_PRICE)) return 'priceRange';
        return '';
      }
      const n = Number(a.price);
      if (!n) return 'noPrice';
      if (!/^\d+$/.test(a.price) || n < MIN_PRICE || n > MAX_PRICE) return 'priceRange';
      return '';
    }
    case 'menu':
      return a.menu.some((m) => m.name.trim() && Number(m.price) > 0) ? '' : a.role === 'shop' ? 'needItem' : 'needDish';
    default:
      return '';
  }
}

/* ── What is sent ────────────────────────────────────────────────────────── */

/** The cafe dishes or shop goods that are put up: named and priced, a shop's at most MAX_GOODS. */
export function listedItems(role: string, menu: WizDish[]) {
  const items = menu
    .filter((m) => m.name.trim() && Number(m.price) > 0)
    .map((m) => {
      const photos = [m.photo, m.photo2].filter((p): p is string => !!p);
      return { name: m.name.trim(), price: Number(m.price), unit: m.unit || 'item', ...(photos.length ? { photo: photos[0] } : {}), ...(photos.length > 1 ? { photos } : {}) };
    });
  return role === 'cafe' ? items.map((m) => ({ ...m, unit: 'plate' })) : items.slice(0, MAX_GOODS);
}

/** Cheapest price the listing shows ("from"). */
export function startingPrice(role: string, a: Pick<WizardAnswers, 'price' | 'rooms' | 'menu'>): number {
  const low = (list: number[]) => {
    const p = list.filter((n) => n > 0);
    return p.length ? Math.min(...p) : 0;
  };
  if (isFood(role)) return low(a.menu.map((m) => Number(m.price)));
  if (role === 'homestay') return low(a.rooms.map((r) => Number(r.price)));
  return Number(a.price) || 0;
}

/**
 * The listing's `extras` at sign-up, as the website sends them. `words` gives the few words the
 * payload carries (a driver's route, a guide's service, an unnamed room). A driver's pickup areas
 * are added by the store (onboardingAreas).
 */
export function wizardExtras(
  a: Pick<WizardAnswers, 'role' | 'name' | 'phone' | 'price' | 'rooms' | 'menu'> & {
    photos: string[];
    offers: string[];
    hostName: string;
    /** A cafe's delivery distance in metres; 0 or missing: it does not deliver. */
    deliveryM?: number;
  },
  words: { offer: (k: string) => string; dayRoute: string; dayService: string; roomN: (n: number) => string }
): Record<string, unknown> {
  const offers = offerLabels(a.role, a.offers, words.offer);
  const images = a.photos;
  const phone = a.phone;
  switch (a.role) {
    case 'homestay': {
      const rooms = listedRooms(a.rooms, words.roomN);
      const guests = roomsCapacity(rooms);
      return { host_name: a.hostName, images, amenities: offers, contact_phone: phone, rooms, ...(guests > 0 ? { capacity: guests } : {}) };
    }
    case 'driver':
      return { images, tags: offers, contact_phone: phone, routes: [{ route: words.dayRoute, price: Number(a.price) || 0, unit: 'day' }] };
    case 'guide':
      return { host_name: a.name, images, tags: offers, contact_phone: phone, services: [{ name: words.dayService, price: Number(a.price) || 0, unit: 'day' }] };
    case 'cafe':
      return {
        host_name: a.hostName,
        images,
        amenities: offers,
        contact_phone: phone,
        menu: listedItems('cafe', a.menu),
        // Delivery, and how far (metres), when the cafe delivers.
        ...(a.deliveryM ? { delivery: true, delivery_radius_m: a.deliveryM } : {}),
      };
    case 'shop':
      return { host_name: a.hostName, images, amenities: offers, contact_phone: phone, goods: listedItems('shop', a.menu) };
    default:
      return {};
  }
}

/* ── A listing's saved rooms (the listing editor) ────────────────────────── */

/**
 * A saved room (the server's shape) as the rooms editor holds it, as the website's listing page
 * reads it (pages/ProviderListingEdit.tsx pricedRows): its price, per person or the whole room, what
 * it sleeps (left unset when it never said), its extra mattress, what it has (only values from the
 * lists), its photos (an older room's single `photo` becomes the first) and its Full switch.
 */
export function roomsFromSaved(rows: unknown): WizRoom[] {
  return (Array.isArray(rows) ? rows : []).filter((r) => r && typeof r === 'object').map((raw) => {
    const r = raw as Record<string, unknown>;
    const fit = roomFit(r);
    const price = Math.floor(Number(r.price)) || 0;
    const photos = Array.isArray(r.photos) && r.photos.length
      ? r.photos.map(String).filter(Boolean).slice(0, MAX_ROOM_PHOTOS)
      : typeof r.photo === 'string' && r.photo ? [r.photo] : [];
    const one = <T extends readonly string[]>(list: T, v: unknown) => ((list as readonly unknown[]).includes(v) ? (v as string) : undefined);
    const room: WizRoom = {
      name: String(r.name ?? ''),
      price: price > 0 ? String(price) : '',
      occ: fit.occ ? String(fit.occ) : '',
      photos,
    };
    if (r.per_person === true) room.perPerson = true;
    if (fit.extraBeds) {
      room.extra = fit.extraBeds;
      if (fit.extraBedPrice) room.extraPrice = String(fit.extraBedPrice);
    }
    const bed = one(ROOM_BEDS, r.bed);
    const bath = one(ROOM_BATHS, r.bath);
    const food = one(ROOM_FOODS, r.food);
    if (bed) room.bed = bed;
    if (bath) room.bath = bath;
    if (food) room.food = food;
    if (r.available === false) room.available = false;
    return room;
  });
}

/**
 * The rooms as the server takes them from the listing editor (the website's pricedPayload): named
 * rooms only, a night each, with what each sleeps and its extra mattress, its Full switch, per
 * person, what it has and its whole photo list (an empty one clears it; the first is the cover).
 */
export function roomsPayload(rooms: WizRoom[]): (ListedRoom & { available?: false })[] {
  return rooms.filter((r) => r.name.trim()).map((r) => {
    const fit = roomFit({ occ: r.occ, extra_beds: r.extra, extra_bed_price: r.extraPrice });
    const photos = (r.photos ?? []).filter(Boolean).slice(0, MAX_ROOM_PHOTOS);
    return {
      name: r.name.trim(),
      price: Math.floor(Number(r.price)) || 0,
      unit: 'night' as const,
      ...(fit.occ ? { occ: fit.occ } : {}),
      ...(fit.extraBeds ? { extra_beds: fit.extraBeds, ...(fit.extraBedPrice ? { extra_bed_price: fit.extraBedPrice } : {}) } : {}),
      ...(r.available === false ? { available: false as const } : {}),
      ...(r.perPerson ? { per_person: true as const } : {}),
      ...(r.bed ? { bed: r.bed } : {}),
      ...(r.bath ? { bath: r.bath } : {}),
      ...(r.food ? { food: r.food } : {}),
      photos,
      ...(photos.length ? { photo: photos[0] } : {}),
    };
  });
}

/** A named room that does not say what it sleeps: the listing editor will not save it (the website's rooms_need_sleeps). */
export function roomsNeedSleeps(rooms: WizRoom[]): boolean {
  return rooms.some((r) => r.name.trim() && !roomFit({ occ: r.occ }).occ);
}

/** A new listing's place check: a Google Maps link and/or the phone's reading (POST /listings/:id/location/verify). */
export type LocationCheck = {
  maps_url?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  mocked?: boolean;
};

/**
 * The wizard's place check as the server takes it, or null when there is nothing to check (no link
 * and no reading, or a driver or guide, who have no place of their own). The website's
 * useHostWizard `locationCheck`.
 */
export function locationCheckFor(
  type: string,
  mapsUrl: string,
  gps: { latitude: number; longitude: number; accuracy: number; mocked?: boolean } | null
): LocationCheck | null {
  const link = (mapsUrl || '').trim();
  if (!link && !gps) return null;
  if (type !== 'homestay' && type !== 'cafe' && type !== 'shop') return null;
  return {
    ...(link ? { maps_url: link } : {}),
    ...(gps ? { latitude: gps.latitude, longitude: gps.longitude, accuracy: gps.accuracy, ...(gps.mocked ? { mocked: true } : {}) } : {}),
  };
}

/** The description the server needs; the wizard asks none (the website writes it from the answers). */
export function describeListing(base: string, offers: string[]): string {
  return `${base}${offers.length ? ` ${offers.join(', ')}.` : ''}`;
}

/* ── Any listing ─────────────────────────────────────────────────────────── */

/**
 * What the host forms still need, as the string keys their toast and field borders use.
 */
export type SetupMissingKey =
  | 'setupMissingName'
  | 'setupMissingLocation'
  | 'setupMissingPin'
  | 'setupMissingDescription'
  | 'setupMissingPrice';

export type ListingInput = {
  name: string;
  location: string;
  pin: { latitude: number; longitude: number } | null;
  description: string;
  price: string;
};

export type ListingMissingKey = SetupMissingKey;

/**
 * What any listing needs before it can be saved in the listing editor: a name, a place with a pin
 * in India (pan-India listings), a description long enough to read and a price from ₹100.
 */
export function listingMissing(input: ListingInput): ListingMissingKey[] {
  const missing: ListingMissingKey[] = [];
  if (input.name.trim().length <= 1) missing.push('setupMissingName');
  if (input.location.trim().length <= 1) missing.push('setupMissingLocation');
  if (!input.pin || !inListingRegion(input.pin)) missing.push('setupMissingPin');
  if (input.description.trim().length <= 9) missing.push('setupMissingDescription');
  // Whole rupees between ₹100 and ₹1,00,000 (the listing editor's own rule, unchanged).
  const price = input.price.trim();
  if (!/^\d+$/.test(price) || Number(price) < 100 || Number(price) > 100000) missing.push('setupMissingPrice');
  return missing;
}

/**
 * What an existing listing needs before the listing editor saves it, as the website's
 * (pages/ProviderListingEdit.tsx save): a name, a place and a description. No pin (the place is
 * confirmed on its own Location card) and no typed price (a priced offer sets it).
 */
export function listingEditMissing(input: Pick<ListingInput, 'name' | 'location' | 'description'>): ListingMissingKey[] {
  const missing: ListingMissingKey[] = [];
  if (!input.name.trim()) missing.push('setupMissingName');
  if (!input.location.trim()) missing.push('setupMissingLocation');
  if (!input.description.trim()) missing.push('setupMissingDescription');
  return missing;
}

/**
 * The listing's "from" price when the editor saves, as the website's: the cheapest priced offer
 * (rooms, menu, goods, services, or a driver's routes), else the host's own price.
 */
export function listingSavePrice(offerPrices: number[], own: number): number {
  const priced = offerPrices.filter((n) => Number.isFinite(n) && n > 0);
  return priced.length ? Math.min(...priced) : own;
}

/**
 * The host sign-up's questions, one per screen, in the website's order (useHostWizard stepsFor):
 * the business type, where it is, the name and number, what you give and the photos, then the
 * price (rooms for a homestay) or the menu (a cafe) / goods (a shop), a driver's pickup areas, and
 * the review.
 */
export type SetupStep = 'type' | 'place' | 'name' | 'extras' | 'price' | 'menu' | 'areas' | 'review';

export function setupStepsFor(role: string | null | undefined): SetupStep[] {
  // A driver's covered places are pills on the place step, so there is no separate areas step.
  return ['type', 'place', 'name', 'extras', isFood(role) ? 'menu' : 'price', 'review'];
}

/** An Indian mobile number (the website's lib/hostFormChecks isValidPhone): 10 digits from 6 to 9, a +91 or 0 in front dropped. */
export function isValidPhone(raw: string): boolean {
  let d = (raw || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d);
}

/** The last 10 digits of a stored number (+91 98765 43210 → 9876543210), to prefill the WhatsApp field. */
export const last10 = (p?: string | null) => (p || '').replace(/\D/g, '').slice(-10);
