import { toPlaces } from '../places';

const row = (display_name: string, lat = 27.04, lon = 88.26) => ({ display_name, lat, lon });

describe('toPlaces', () => {
  it('keeps the first two parts of the postal chain as the label', () => {
    const [place] = toPlaces([row('Chowrasta, Darjeeling, Darjeeling Pulbazar, West Bengal, 734101, India', 27.0447, 88.2677)]);
    expect(place).toEqual({ label: 'Chowrasta, Darjeeling', latitude: 27.0447, longitude: 88.2677 });
  });

  it('lists a place once when the geocoder returns it twice', () => {
    const places = toPlaces([row('Chowrasta, Darjeeling, A'), row('Chowrasta, Darjeeling, B', 27.05)]);
    expect(places).toHaveLength(1);
    expect(places[0].latitude).toBe(27.04);
  });

  it('drops rows without usable coordinates instead of pinning them at 0, 0', () => {
    expect(toPlaces([row('Nowhere, X', NaN, 88)])).toEqual([]);
  });

  it('caps the list', () => {
    const rows = Array.from({ length: 9 }, (_, i) => row(`Place ${i}, Darjeeling`));
    expect(toPlaces(rows)).toHaveLength(5);
    expect(toPlaces(rows, 3)).toHaveLength(3);
  });

  it('skips a row with no name', () => {
    expect(toPlaces([row('')])).toEqual([]);
  });
});
