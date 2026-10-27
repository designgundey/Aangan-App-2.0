import { inServiceRegion } from '../region';

describe('inServiceRegion', () => {
  it('accepts places around Darjeeling', () => {
    expect(inServiceRegion({ latitude: 27.0447, longitude: 88.2677 })).toBe(true);
    expect(inServiceRegion({ latitude: 26.7, longitude: 88.4 })).toBe(true);
  });

  it('refuses places elsewhere', () => {
    expect(inServiceRegion({ latitude: 37.422, longitude: -122.084 })).toBe(false);
    expect(inServiceRegion({ latitude: 28.6, longitude: 77.2 })).toBe(false);
  });

  it('refuses coordinates that are not numbers', () => {
    expect(inServiceRegion({ latitude: NaN, longitude: 88.2 })).toBe(false);
  });
});
