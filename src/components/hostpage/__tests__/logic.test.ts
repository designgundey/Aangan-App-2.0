import { directionUrl, featuredListing, serviceIcon, servicePath, servicesKey, serviceUnitKey, viewerPhotos, withAlpha } from '../logic';

describe('host page rules (the website HostPage)', () => {
  const stay = { type: 'homestay', name: 'Sukhim Farmstay', location: 'Sukhim', latitude: 27.1, longitude: 88.2 };

  it('gives Direction only to travellers on a homestay', () => {
    expect(directionUrl(stay, false)).toBe('https://www.google.com/maps/dir/?api=1&destination=27.1,88.2');
    expect(directionUrl(stay, true)).toBeNull();
    expect(directionUrl({ ...stay, type: 'driver' }, false)).toBeNull();
  });

  it('falls back to a search for the name and place, then to none', () => {
    expect(directionUrl({ ...stay, latitude: null, longitude: null }, false))
      .toBe('https://www.google.com/maps/search/?api=1&query=Sukhim%20Farmstay%20Sukhim');
    expect(directionUrl({ type: 'homestay', name: 'X' }, false)).toBeNull();
  });

  it('books the listing the host picked, else the first', () => {
    const list = [{ id: 'a' }, { id: 'b' }];
    expect(featuredListing(list, 'b')?.id).toBe('b');
    expect(featuredListing(list, 'gone')?.id).toBe('a');
    expect(featuredListing(list)?.id).toBe('a');
    expect(featuredListing([], 'b')).toBeUndefined();
  });

  it('prices a night for a homestay, a day for a driver or guide', () => {
    expect(serviceUnitKey('homestay')).toBe('hostPerNight');
    expect(serviceUnitKey('guide')).toBe('hostPerDay');
    expect(serviceUnitKey('cafe')).toBeNull();
    expect(serviceIcon('driver')).toBe('car');
    expect(serviceIcon('boat')).toBe('home');
    expect(servicesKey(1)).toBe('hpServicesOne');
    expect(servicesKey(3)).toBe('hpServicesOther');
  });

  it('opens the editor in the host view, the listing otherwise', () => {
    expect(servicePath({ id: '1', type: 'homestay' }, true)).toBe('/provider/listing-editor?id=1');
    expect(servicePath({ id: '1', type: 'homestay' }, false)).toBe('/stay/1');
    expect(servicePath({ id: '1', type: 'guide' }, false)).toBe('/listing/1');
  });

  it('browses the cover and up to 12 photos, each once', () => {
    const g = Array.from({ length: 15 }, (_, i) => `p${i}`);
    expect(viewerPhotos('p0', g)).toEqual(g.slice(0, 12));
    expect(viewerPhotos(undefined, ['a', 'a', 'b'])).toEqual(['a', 'b']);
  });

  it('adds an alpha to a hex colour', () => {
    expect(withAlpha('#E60000', 0.35)).toBe('#E6000059');
    expect(withAlpha('red', 0.35)).toBe('red');
  });
});
