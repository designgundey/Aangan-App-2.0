/**
 * The booking form's rules, the same as the website's components/listing-detail/useBookingFlow.ts
 * and ReserveSection.tsx: which rooms and routes a listing has, what the request comes to (the
 * server's lib/bookingAmount.ts + lib/bookingDetails.ts), what has to be filled in before it is
 * worth sending (checked before the login wall, QA 2.4), and the POST /bookings body.
 */
import type { StringKey } from '@/i18n';
import { roomFit, roomNightly, roomOpen, roomUnits } from './roomFit';
import { normalizeRoutes, routeForTrip } from './routeFares';

/** What the booking screen holds (the website's BookingForm). */
export interface BookingForm {
  check_in: string;
  check_out: string;
  guests: number;
  notes: string;
  /** A driver booking: which of the driver's routes. */
  route?: string;
  /** A guide booking: which of the guide's services. */
  services?: string[];
  /** A homestay booking: which of the host's rooms. Its price sets the total. */
  room?: string;
  /** A homestay booking: how many rooms. The server has no field for it, so the host reads it in the message. */
  rooms?: number;
  /** A homestay with room types: how many of each room, by name (several types at once). The first is `room`. */
  room_counts?: Record<string, number>;
  /** A driver booking: where from, where to, pickup time, and days on a day-rate route. */
  pickup_place?: string;
  drop_place?: string;
  pickup_time?: string;
  days?: number;
  /** A referral voucher to take off the host's price, and its discount for the breakdown. */
  voucher_id?: string;
  voucher_pct?: number;
}

export type BookingErrors = Partial<Record<'route' | 'check_in' | 'check_out' | 'guests' | 'room', string>>;

/** The listing as the form reads it: its type, its rate, and the host's extras. */
export type BookItem = {
  id?: string;
  type?: string;
  price?: number;
  max_guests?: number;
  guests?: number;
  extras?: Record<string, any> | null;
};

export type Room = {
  name: string; price: number; per_person?: boolean; occ?: number; extra_beds?: number; extra_bed_price?: number;
  photo?: string; photos?: string[]; available?: boolean; bed?: string; bath?: string; food?: string;
};

/** The host's rooms, each with a name (listing extras, as the profile writes them). */
export function roomsOf(item: BookItem | null | undefined): Room[] {
  const rooms = Array.isArray(item?.extras?.rooms) ? item!.extras!.rooms : [];
  return rooms.filter((r: any) => r && String(r.name || '').trim());
}

/** The driver's routes in one shape; a bare string is a one-way route with no price of its own. */
export function routesOf(item: BookItem | null | undefined): { name: string; price: number; unit: 'trip' | 'day' }[] {
  const routes = Array.isArray(item?.extras?.routes) ? item!.extras!.routes : [];
  return routes.map((r: any) => (typeof r === 'string'
    ? { name: r.trim(), price: 0, unit: 'trip' as const }
    : { name: String(r?.route || r?.name || '').trim(), price: Number(r?.price) || 0, unit: r?.unit === 'day' ? 'day' as const : 'trip' as const }))
    .filter((r: { name: string }) => r.name);
}

/** The chosen route, when it is one of the driver's. */
export function chosenRoute(item: BookItem | null | undefined, name?: string) {
  const want = String(name || '').trim().toLowerCase();
  return want ? routesOf(item).find((r) => r.name.toLowerCase() === want) || null : null;
}

/** The chosen room, when it is one of the host's. */
export function chosenRoom(item: BookItem | null | undefined, name?: string): Room | null {
  const want = String(name || '').trim().toLowerCase();
  return want ? roomsOf(item).find((r) => r.name.trim().toLowerCase() === want) || null : null;
}

/** Whole nights between two YYYY-MM-DD days (0 when either is missing). */
export function nightsOf(form: Pick<BookingForm, 'check_in' | 'check_out'>): number {
  return form.check_in && form.check_out
    ? Math.max(0, Math.round((Date.parse(form.check_out) - Date.parse(form.check_in)) / 86_400_000)) : 0;
}

/**
 * What the request comes to, by the server's rule: a room is its night (lib/roomFit.ts roomNightly)
 * x nights; otherwise a homestay is the rate x people x nights. A driver is the route's price per
 * trip, or its day rate x days, else the listing rate. A guide is the listing rate.
 */
export function bookingTotal(item: BookItem | null | undefined, form: BookingForm): number {
  const rate = Number(item?.price) || 0;
  const guests = Math.max(1, Number(form.guests) || 1);
  if (item?.type === 'homestay') {
    const nights = nightsOf(form);
    const picked = pickedRooms(item, form);
    // Several rooms (or more than one of a room): each room's night, times how many, added up.
    // The people are shared out room by room, up to what each sleeps.
    if (picked.length > 1 || (picked[0]?.count ?? 0) > 1) {
      let left = guests;
      let sum = 0;
      for (const { room: r, count } of picked) {
        for (let k = 0; k < count; k += 1) {
          const here = Math.max(1, Math.min(left, roomFit(r).occ || left));
          left = Math.max(0, left - here);
          sum += roomNightly(r, here);
        }
      }
      if (sum > 0) return sum * nights;
    }
    const room = chosenRoom(item, form.room);
    // The server uses the room whenever its night comes to more than 0 (a free room with a paid mattress too).
    const nightly = room ? roomNightly(room, guests) : 0;
    if (nightly > 0) return nightly * nights;
    return rate * guests * nights;
  }
  if (item?.type === 'driver') {
    const route = chosenRoute(item, form.route);
    if (route?.unit === 'day') return (route.price || rate) * Math.max(1, Number(form.days) || 1);
    return route?.price || rate;
  }
  return rate;
}

/** How many people this booking can be for: the listing's cap, and a stay's room cap (sleeps + extra mattresses). */
export function maxGuestsOf(item: BookItem | null | undefined, form: Pick<BookingForm, 'room' | 'room_counts'>): number {
  const isDriver = item?.type === 'driver';
  const baseMax = Number(item?.max_guests) || (isDriver ? (Number(item?.extras?.seats) || 6) : (Number(item?.extras?.capacity) || 10));
  // Several rooms: what they sleep together.
  const picked = item?.type === 'homestay' ? pickedRooms(item, form) : [];
  const roomOcc = picked.length
    ? picked.reduce((n, p) => n + (roomFit(p.room).max || 0) * p.count, 0)
    : item?.type === 'homestay' ? roomFit(chosenRoom(item, form.room)).max || 0 : 0;
  return roomOcc > 0 ? Math.min(baseMax, roomOcc) : baseMax;
}

/**
 * What has to be true before this booking is worth sending (the website's validate), as string
 * keys. Runs before the login redirect, so nobody signs in only to learn they needed dates.
 */
export function validateBooking(item: BookItem | null | undefined, form: BookingForm): Partial<Record<keyof BookingErrors, StringKey | { key: StringKey; max: number }>> {
  const next: Partial<Record<keyof BookingErrors, StringKey | { key: StringKey; max: number }>> = {};
  if (item?.type === 'homestay') {
    if (!form.check_in) next.check_in = 'bkDatesRequired';
    if (!form.check_out) next.check_out = 'bkDatesRequired';
    if (form.check_in && form.check_out && form.check_out <= form.check_in) next.check_out = 'bkDatesOrder';
    // A room the host marked full after it was picked cannot be sent (the server refuses it too).
    const rooms = roomsOf(item);
    const picked = chosenRoom(item, form.room);
    if (rooms.length && !rooms.some(roomOpen)) next.room = 'bkRoomsAllFull';
    else if (picked && !roomOpen(picked)) next.room = 'bkRoomFullPick';
  }
  // A driver or guide request needs the day, so the host knows what they are accepting.
  if ((item?.type === 'driver' || item?.type === 'guide') && !form.check_in) next.check_in = 'bkDateRequired';
  if (item?.type === 'driver' && (!form.pickup_place?.trim() || !form.drop_place?.trim())) next.route = 'bkRouteRequired';
  const maxGuests = maxGuestsOf(item, form);
  if (!(Number(form.guests) >= 1)) next.guests = 'bkGuestsRequired';
  else if (Number(form.guests) > maxGuests) next.guests = { key: item?.type === 'driver' ? 'bkPassengersMax' : 'bkGuestsMax', max: maxGuests };
  return next;
}

/** The POST /bookings body, field for field as the website sends it. */
export function bookingBody(item: BookItem & { id: string; type: string }, form: BookingForm) {
  const isDriver = item.type === 'driver';
  return {
    listing_id: item.id,
    listing_type: item.type,
    check_in: form.check_in || null,
    check_out: form.check_out || null,
    guests: Number(form.guests) || 1,
    notes: roomsNote(item.type, form),
    route_name: isDriver && form.route ? form.route : undefined,
    services: item.type === 'guide' && form.services?.length ? form.services : undefined,
    room: item.type === 'homestay' && chosenRoom(item, form.room) ? form.room : undefined,
    // The fare itself is worked out by the server from the driver's prices.
    pickup_place: isDriver && form.pickup_place?.trim() ? form.pickup_place.trim() : undefined,
    drop_place: isDriver && form.drop_place?.trim() ? form.drop_place.trim() : undefined,
    pickup_time: isDriver && form.pickup_time ? form.pickup_time : undefined,
    days: isDriver && chosenRoute(item, form.route)?.unit === 'day' ? Math.max(1, Number(form.days) || 1) : undefined,
    voucher_id: form.voucher_id || undefined,
  };
}

/** Find a ride's From and To pick the driver's matching route, so the total is that trip's fare. */
export function routeForSearch(item: BookItem | null | undefined, from: string, to: string): string | undefined {
  if (item?.type !== 'driver') return undefined;
  return routeForTrip(normalizeRoutes(item?.extras?.routes), from, to)?.route;
}

/** "NJP to Darjeeling" / "NJP → Darjeeling" / "NJP - Darjeeling": the two ends, when a route names them. */
export function routeEnds(name: string): [string, string] | null {
  const parts = name.split(/\s*(?:→|->|–|—|\bto\b|\s-\s)\s*/i).map((p) => p.trim()).filter(Boolean);
  return parts.length === 2 ? [parts[0], parts[1]] : null;
}

/** How many steps the booking screen has: a guide picks the day first; a stay or a ride is one screen. */
export function bookingSteps(type: string | undefined): number {
  return type === 'guide' ? 2 : 1;
}

/** Listing types whose bookings are requests the host accepts first (server: HOST_APPROVAL_TYPES). */
export const HOST_ASKED = new Set(['homestay', 'driver', 'guide']);

/** Places offered as you type a pickup or drop; anything else can be typed too (as Find a ride). */
export const RIDE_PLACES = ['Darjeeling', 'Ghum', 'Tiger Hill', 'Kurseong', 'Mirik', 'Kalimpong', 'Siliguri', 'NJP Station', 'Bagdogra Airport', 'Gangtok', 'Sittong', 'Lamahatta', 'Takdah', 'Lepchajagat', 'Sukhia Pokhri', 'Pelling', 'Namchi', 'Ravangla'];

/** The rooms chosen, with how many of each (room_counts, else the one `room`), in the host's order. */
export function pickedRooms(item: BookItem | null | undefined, form: Pick<BookingForm, 'room' | 'room_counts'>): { room: Room; count: number }[] {
  const counts = form.room_counts ?? {};
  const named = Object.keys(counts).some((k) => (counts[k] ?? 0) > 0);
  return roomsOf(item).flatMap((room) => {
    const want = named
      ? Math.max(0, Math.floor(counts[room.name] ?? 0))
      : room.name.trim().toLowerCase() === String(form.room || '').trim().toLowerCase() ? 1 : 0;
    // Never more of a room than the host has.
    const count = Math.min(want, roomUnits(room));
    return count > 0 ? [{ room, count }] : [];
  });
}

/**
 * The message to the host, with the rooms in front when a homestay guest wants more than one:
 * "Rooms: Family room × 2, Mountain view double × 1." or, with no room types, "Rooms: 2.".
 */
export function roomsNote(type: string, form: Pick<BookingForm, 'notes' | 'rooms' | 'room_counts'>): string {
  if (type !== 'homestay') return form.notes;
  const named = Object.entries(form.room_counts ?? {}).filter(([, n]) => (n ?? 0) > 0);
  const total = named.reduce((s, [, n]) => s + n, 0);
  const head = named.length && total > 1
    ? `Rooms: ${named.map(([name, n]) => `${name} × ${n}`).join(', ')}.`
    : !named.length && (Number(form.rooms) || 1) > 1 ? `Rooms: ${Number(form.rooms)}.` : '';
  return [head, form.notes.trim()].filter(Boolean).join(' ') || form.notes;
}
