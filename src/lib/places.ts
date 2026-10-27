export type Place = { label: string; latitude: number; longitude: number };

type GeocodeRow = { display_name: string; lat: number; lon: number };

/**
 * Turns the server's geocoder rows into the short suggestions the setup screen lists.
 *
 * Nominatim names a place with its whole postal chain ("Chowrasta, Darjeeling, Darjeeling
 * Pulbazar, Darjeeling, West Bengal, 734101, India"), so the label keeps the first two parts. It
 * also often returns the same place twice a few metres apart, so one row per label, and rows
 * without usable coordinates are dropped rather than becoming a pin at 0, 0.
 */
export function toPlaces(rows: GeocodeRow[], max = 5): Place[] {
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const row of rows) {
    if (!Number.isFinite(row.lat) || !Number.isFinite(row.lon)) continue;
    const label = row.display_name.split(',').slice(0, 2).join(',').trim();
    if (!label || seen.has(label)) continue;
    seen.add(label);
    places.push({ label, latitude: row.lat, longitude: row.lon });
    if (places.length >= max) break;
  }
  return places;
}
