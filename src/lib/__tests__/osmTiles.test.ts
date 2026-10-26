import { OSM_TILE_HOST, TILE_SIZE, tileView, worldTile } from '../osmTiles';

describe('worldTile', () => {
  it('puts the origin of the world at the centre of the grid', () => {
    const t = worldTile(0, 0, 1);
    expect(t.x).toBeCloseTo(1, 6);
    expect(t.y).toBeCloseTo(1, 6);
  });

  it('matches a published reference tile', () => {
    // The OSM wiki's slippy-map example: London (51.5074 N, 0.1278 W) at zoom 10 is tile 511/340.
    const london = worldTile(51.5074, -0.1278, 10);
    expect(Math.floor(london.x)).toBe(511);
    expect(Math.floor(london.y)).toBe(340);
  });

  it('puts Darjeeling at zoom 15 in the tile the formula gives', () => {
    const t = worldTile(27.036, 88.2627, 15);
    expect(Math.floor(t.x)).toBe(24417);
    expect(Math.floor(t.y)).toBe(13826);
  });

  it('clamps a latitude beyond the Mercator limit instead of returning NaN', () => {
    expect(Number.isFinite(worldTile(90, 10, 5).y)).toBe(true);
    expect(Number.isFinite(worldTile(-90, 10, 5).y)).toBe(true);
  });
});

describe('tileView', () => {
  const view = tileView(27.036, 88.2627, 15, 350, 150);

  it('centres the pin in the viewport', () => {
    expect(view.pin).toEqual({ x: 175, y: 75 });
  });

  it('returns tiles that cover the whole viewport', () => {
    expect(view.tiles.length).toBeGreaterThan(0);
    const left = Math.min(...view.tiles.map((t) => t.left));
    const top = Math.min(...view.tiles.map((t) => t.top));
    const right = Math.max(...view.tiles.map((t) => t.left)) + TILE_SIZE;
    const bottom = Math.max(...view.tiles.map((t) => t.top)) + TILE_SIZE;
    expect(left).toBeLessThanOrEqual(0);
    expect(top).toBeLessThanOrEqual(0);
    expect(right).toBeGreaterThanOrEqual(350);
    expect(bottom).toBeGreaterThanOrEqual(150);
  });

  it('draws each tile once, from the OSM host', () => {
    const keys = view.tiles.map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const t of view.tiles) {
      expect(t.url.startsWith(`${OSM_TILE_HOST}/15/`)).toBe(true);
      expect(t.url.endsWith('.png')).toBe(true);
    }
  });

  it('places the pin\'s own tile so the pin lands on the viewport centre', () => {
    const centre = worldTile(27.036, 88.2627, 15);
    const tile = view.tiles.find(
      (t) => t.key === `15/${Math.floor(centre.x)}/${Math.floor(centre.y)}`
    );
    expect(tile).toBeDefined();
    const pinX = tile!.left + (centre.x - Math.floor(centre.x)) * TILE_SIZE;
    const pinY = tile!.top + (centre.y - Math.floor(centre.y)) * TILE_SIZE;
    expect(Math.abs(pinX - 175)).toBeLessThanOrEqual(1);
    expect(Math.abs(pinY - 75)).toBeLessThanOrEqual(1);
  });

  it('can load tiles from another host, such as the backend tile proxy', () => {
    const proxied = tileView(27.036, 88.2627, 15, 350, 150, 'https://api.example.test/api/maps/tiles');
    expect(proxied.tiles.length).toBe(view.tiles.length);
    for (const t of proxied.tiles) {
      expect(t.url.startsWith('https://api.example.test/api/maps/tiles/15/')).toBe(true);
    }
  });

  it('wraps tiles across the antimeridian rather than asking for a tile that does not exist', () => {
    const wide = tileView(0, 179.999, 3, 600, 150);
    for (const t of wide.tiles) {
      const x = Number(t.url.split('/').slice(-2)[0]);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(8);
    }
  });
});
