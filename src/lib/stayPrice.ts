// Copied from the website's frontend/src/lib/stayPrice.ts; keep the two in step.
/**
 * The price a homestay leads with on cards and at the top of its page.
 *
 * A homestay has two rates that mean different things: the listing's own rate is per person per
 * night (used when no room is picked: rate x guests x nights), while each room is one price per
 * night for the whole room (backend lib/bookingAmount.ts). Showing "₹1,000 / person / night" on
 * the card and "₹1,000 per night, sleeps 2" on the room read as a contradiction, so a homestay
 * with priced rooms leads with its cheapest room, per room per night, and the per-person rate is
 * only shown for a homestay without rooms.
 *
 * Rooms may also be priced per person (user decision 2026-11-30). A homestay with whole rooms still
 * leads with its cheapest whole room ("From" when it also has per-person rooms); one whose rooms are
 * all per person leads with its cheapest per-person room.
 */
export interface StayPrice {
  price: number;
  /** true: the price is one room for one night. false: one person for one night. */
  perRoom: boolean;
  /** More than one room price: say "From". */
  from: boolean;
}

export function stayPrice(item: any): StayPrice | null {
  const rooms: any[] = Array.isArray(item?.extras?.rooms) ? item.extras.rooms : [];
  const open = rooms.filter((r) => r && String(r.name || '').trim() && r.available !== false && Number(r.price) > 0);
  const whole = open.filter((r) => r.per_person !== true).map((r) => Number(r.price));
  const perPerson = open.filter((r) => r.per_person === true).map((r) => Number(r.price));
  if (whole.length) return { price: Math.min(...whole), perRoom: true, from: new Set(whole).size > 1 || perPerson.length > 0 };
  if (perPerson.length) return { price: Math.min(...perPerson), perRoom: false, from: new Set(perPerson).size > 1 };
  const rate = Number(item?.price);
  return Number.isFinite(rate) && rate > 0 ? { price: rate, perRoom: false, from: false } : null;
}
