/**
 * A map preview built from OpenStreetMap raster tiles.
 *
 * OpenStreetMap has no static-map API, so the preview is assembled from the standard 256px tiles
 * at one zoom level: work out which tiles cover a viewport centred on the pin, and where the pin
 * falls among them. No key, no billing, nothing to configure.
 *
 * Use and credit follow the OSM tile policy (operations.osmfoundation.org/policies/tiles): the
 * tiles are for light use with an identifying User-Agent, and every map must carry
 * "© OpenStreetMap contributors".
 *
 * The app does NOT call tile.openstreetmap.org itself. A phone's image loader cannot be made to
 * send our User-Agent, and the tile servers answer anonymous app traffic with an "Access blocked"
 * picture rather than a map. Tiles are loaded through the aangan backend (`/api/maps/tiles`),
 * which sends the right User-Agent and caches every tile. The direct host below is only the
 * fallback for the no-server demo.
 *
 * If listing pages ever get heavy traffic, move to a tile provider or the Google Static Maps path
 * in LocationCard rather than leaning on the community servers.
 */

export const TILE_SIZE = 256;
export const OSM_TILE_HOST = 'https://tile.openstreetmap.org';
export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';
export const OSM_ATTRIBUTION_URL = 'https://www.openstreetmap.org/copyright';

/** The Web Mercator limit; latitudes beyond it have no tile. */
const MAX_LAT = 85.0511287798;

/** Where a coordinate sits on the world tile grid at a zoom, in fractional tiles. */
export function worldTile(latitude: number, longitude: number, zoom: number): { x: number; y: number } {
  const lat = Math.max(-MAX_LAT, Math.min(MAX_LAT, latitude));
  const n = 2 ** zoom;
  const rad = (lat * Math.PI) / 180;
  return {
    x: ((longitude + 180) / 360) * n,
    y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n,
  };
}

export type TileView = {
  /** Each tile to draw, positioned in pixels from the viewport's top-left corner. */
  tiles: { key: string; url: string; left: number; top: number }[];
  /** Where the pin sits in the viewport. Always its centre; returned so callers need not assume. */
  pin: { x: number; y: number };
};

/**
 * The tiles needed to fill a `width` x `height` viewport centred on the pin, with each tile's
 * pixel offset in that viewport.
 */
export function tileView(
  latitude: number,
  longitude: number,
  zoom: number,
  width: number,
  height: number,
  /** Where tiles are fetched from. The backend's tile route in a real build. */
  host: string = OSM_TILE_HOST
): TileView {
  const n = 2 ** zoom;
  const centre = worldTile(latitude, longitude, zoom);
  const cx = centre.x * TILE_SIZE;
  const cy = centre.y * TILE_SIZE;

  const minX = Math.floor((cx - width / 2) / TILE_SIZE);
  const maxX = Math.floor((cx + width / 2) / TILE_SIZE);
  const minY = Math.floor((cy - height / 2) / TILE_SIZE);
  const maxY = Math.floor((cy + height / 2) / TILE_SIZE);

  const tiles: TileView['tiles'] = [];
  for (let ty = minY; ty <= maxY; ty += 1) {
    // Past the poles there is nothing to draw.
    if (ty < 0 || ty >= n) continue;
    for (let tx = minX; tx <= maxX; tx += 1) {
      // The world wraps east-west, so a viewport over the antimeridian reuses tiles.
      const wrapped = ((tx % n) + n) % n;
      tiles.push({
        key: `${zoom}/${tx}/${ty}`,
        url: `${host}/${zoom}/${wrapped}/${ty}.png`,
        left: Math.round(tx * TILE_SIZE - (cx - width / 2)),
        top: Math.round(ty * TILE_SIZE - (cy - height / 2)),
      });
    }
  }
  return { tiles, pin: { x: width / 2, y: height / 2 } };
}
