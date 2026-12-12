import { COVER_PLACES, coverPlacesNear } from '../coverPlaces';

describe('a driver’s cover places', () => {
  it('keep their listed order with no starting point', () => {
    expect(coverPlacesNear(null)).toBe(COVER_PLACES);
  });
  it('put the nearest first once there is a starting point', () => {
    expect(coverPlacesNear({ lat: 26.887, lng: 88.187 })[0].name).toBe('Mirik');
    expect(coverPlacesNear({ lat: 27.3389, lng: 88.6065 })[0].name).toBe('Gangtok (Sikkim)');
  });
  it('have unique names', () => {
    expect(new Set(COVER_PLACES.map((p) => p.name)).size).toBe(COVER_PLACES.length);
  });
});
