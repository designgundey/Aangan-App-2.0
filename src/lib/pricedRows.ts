/**
 * A listing's priced rows (menu, goods, food, a guide's services, a driver's routes) as the host
 * forms hold them, and back the way the server takes them (the website's pricedRows /
 * pricedPayload in pages/ProviderListingEdit.tsx). A homestay's rooms have their own editor and
 * payload (lib/setupForm.ts roomsFromSaved / roomsPayload).
 */

/**
 * A priced row. `keep` carries what the row editor does not show (a room's `occ`, `extra_beds`,
 * `photos`, `available`...) so a save does not drop what the website set.
 */
export type Row = { name: string; price: string; unit: string; photo?: string; keep?: Record<string, unknown> };

const SHOWN = new Set(['name', 'route', 'price', 'unit', 'photo']);

/** Most photos one row can carry (backend MAX_ROOM_PHOTOS). */
const MAX_ROW_PHOTOS = 4;

export const rowsFrom = (v: unknown, nameKey: string, unit: string): Row[] =>
  (Array.isArray(v) ? v : []).map((r: any) => {
    // Older listings saved routes as bare strings.
    if (typeof r === 'string') return { name: r, price: '', unit };
    const keep = Object.fromEntries(Object.entries(r ?? {}).filter(([k]) => !SHOWN.has(k)));
    return {
      name: String(r?.[nameKey] ?? r?.name ?? ''),
      price: r?.price ? String(r.price) : '',
      unit: r?.unit || unit,
      ...(r?.photo ? { photo: String(r.photo) } : {}),
      ...(Object.keys(keep).length ? { keep } : {}),
    };
  });

/**
 * The rows as the server takes them: named rows only. A row that also carries a photo list keeps
 * its tile's photo first in that list: the server makes `photos[0]` the row's `photo`, so sending
 * the old list back with a new photo would undo the change.
 */
export const rowsOut = (rows: Row[]) =>
  rows
    .filter((r) => r.name.trim())
    .map((r) => {
      const keep: Record<string, unknown> = { ...(r.keep ?? {}) };
      if (Array.isArray(keep.photos)) {
        const list = (keep.photos as unknown[]).map((u) => (typeof u === 'string' ? u : '')).filter(Boolean);
        // The tile shows the cover (photos[0]); a new photo there takes the cover's place.
        if (r.photo && r.photo !== list[0]) keep.photos = [r.photo, ...list.slice(1).filter((u) => u !== r.photo)].slice(0, MAX_ROW_PHOTOS);
      }
      return { ...keep, name: r.name.trim(), price: Number(r.price) || 0, unit: r.unit, ...(r.photo ? { photo: r.photo } : {}) };
    });
