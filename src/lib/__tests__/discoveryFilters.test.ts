import {
  addDays,
  atPlace,
  filterListings,
  fitsGuests,
  formatDay,
  formatRange,
  freeEntry,
  homeFilterHref,
  journeyDay,
  kindCounts,
  kindOf,
  placeKeys,
  plainMatch,
  readTrip,
  resolveType,
  searchable,
  sortListings,
} from '../discoveryFilters';

const L = (id: string, o: Record<string, unknown> = {}) => ({ id, title: id, ...o });

describe('the list a Home filter hands over', () => {
  it('names the kind in the path and the filters in the address', () => {
    expect(homeFilterHref({ q: ' tea ', type: 'food', near: 'Ghum', within: 10, cheap: true }))
      .toBe('/category/food?q=tea&near=Ghum&within=10&sort=price_asc');
    expect(homeFilterHref({ q: '', type: '', near: '', within: 10, cheap: false })).toBe('/category/all');
  });

  it('reads the panel’s kinds as the API’s', () => {
    expect(resolveType('nature')).toEqual({ type: 'biodiversity', apiType: 'biodiversity' });
    expect(resolveType('food')).toEqual({ type: 'food', apiType: undefined });
    expect(resolveType('all')).toEqual({ type: '', apiType: undefined });
    expect(resolveType('drivers')).toEqual({ type: 'driver', apiType: 'driver' });
    expect(resolveType('homestay')).toEqual({ type: 'homestay', apiType: 'homestay' });
  });
});

describe('matching like the website', () => {
  it('matches a place by its other spellings', () => {
    expect(placeKeys('Ghoom')).toEqual(placeKeys('Ghum'));
    expect(atPlace('Ghoom Monastery Road', 'Ghum')).toBe(true);
    expect(atPlace('Mirik', 'Ghum')).toBe(false);
  });

  it('calls a spot with a ticket paid even when its price is 0', () => {
    expect(freeEntry({ price: 0, extras: { entry_fee: '₹30 per person' } })).toBe(false);
    expect(freeEntry({ price: 50, extras: { entry_fee: 'Free' } })).toBe(true);
    expect(freeEntry({ price: 0, extras: {} })).toBe(true);
    expect(freeEntry({ price: 20 })).toBe(false);
  });

  it('finds cars by the words in the title or the vehicle', () => {
    const list = [L('a', { title: 'Swift Dzire' }), L('b', { extras: { vehicle: 'Mahindra Scorpio' } }), L('c', { title: 'Cab' })];
    expect(filterListings(list, { cab: 'hatchback' }).map((x) => x.id)).toEqual(['a']);
    expect(filterListings(list, { cab: 'suv' }).map((x) => x.id)).toEqual(['b']);
  });

  it('leaves out homestays too small for the group, keeps those with no stated size', () => {
    const list = [L('two', { max_guests: 2 }), L('six', { max_guests: 6 }), L('any')];
    expect(filterListings(list, { type: 'homestay', guests: 4 }).map((x) => x.id)).toEqual(['six', 'any']);
    expect(filterListings(list, { type: 'homestay', guests: 1 })).toHaveLength(3);
    expect(fitsGuests({ max_guests: 8 }, 8)).toBe(true);
  });

  it('filters by price cap, kind, delivery and town', () => {
    const list = [
      L('a', { price: 1200, location: 'Ghoom', tags: ['lake'] }),
      L('b', { price: 0, location: 'Mirik', tags: ['monastery'] }),
      L('c', { price: 4000, type: 'cafe', extras: { home_delivery: true } }),
    ];
    expect(filterListings(list, { maxPrice: 1500 }).map((x) => x.id)).toEqual(['a']);
    expect(filterListings(list, { kind: 'monastery' }).map((x) => x.id)).toEqual(['b']);
    expect(filterListings(list, { delivers: true }).map((x) => x.id)).toEqual(['c']);
    expect(filterListings(list, { place: 'Ghum' }).map((x) => x.id)).toEqual(['a']);
    // Drivers are narrowed by the server, not here.
    expect(filterListings(list, { place: 'Ghum', type: 'driver' })).toHaveLength(3);
  });

  it('puts listings with no price last both ways', () => {
    const list = [L('none'), L('cheap', { price: 100 }), L('dear', { price: 900 })];
    expect(sortListings(list, 'price_asc').map((x) => x.id)).toEqual(['cheap', 'dear', 'none']);
    expect(sortListings(list, 'price_desc').map((x) => x.id)).toEqual(['dear', 'cheap', 'none']);
    expect(sortListings(list, 'recommended').map((x) => x.id)).toEqual(['none', 'cheap', 'dear']);
    expect(sortListings(list, 'name_asc').map((x) => x.id)).toEqual(['cheap', 'dear', 'none']);
  });

  it('reads a spot’s kind from its tags and counts them', () => {
    expect(kindOf({ tags: ['Sunrise'] })).toBe('viewpoint');
    expect(kindOf({ tags: [], type: 'biodiversity' })).toBe('wild');
    expect(kindOf({})).toBe('attraction');
    expect(kindCounts([{ tags: ['lake'] }, { tags: ['lake'] }, { tags: ['temple'] }])).toEqual([{ k: 'lake', n: 2 }, { k: 'temple', n: 1 }]);
    expect(kindCounts([{ tags: ['lake'] }])).toEqual([]);
  });

  it('matches typed words on name, description and place', () => {
    const list = [L('Tea house', { description: 'momo' }), L('b', { location: 'Kurseong' })];
    expect(plainMatch(list, 'MOMO').map((x) => x.id)).toEqual(['Tea house']);
    expect(plainMatch(list, 'kurs').map((x) => x.id)).toEqual(['b']);
    expect(plainMatch(list, ' ')).toHaveLength(2);
    expect(searchable('a')).toBe(false);
    expect(searchable('ab')).toBe(true);
  });
});

describe('the trip and the journey date', () => {
  it('reads either address shape', () => {
    expect(readTrip({ check_in: '2026-12-20', check_out: '2026-12-22', guests: '4' })).toEqual({ checkIn: '2026-12-20', checkOut: '2026-12-22', guests: 4 });
    expect(readTrip({ in: '2026-12-20', adults: '2', children: '1' })).toEqual({ checkIn: '2026-12-20', checkOut: '', guests: 3 });
    expect(readTrip({ in: 'soon' }).checkIn).toBe('');
  });

  it('keeps a journey date only from today on', () => {
    expect(journeyDay('2026-12-07', '2026-12-07')).toBe('2026-12-07');
    expect(journeyDay('2026-12-06', '2026-12-07')).toBe('');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('writes dates as the website does in English', () => {
    expect(formatDay('2026-08-20')).toBe('20 Aug');
    expect(formatRange('2026-08-20', '2026-08-22')).toBe('20 – 22 Aug');
    expect(formatRange('2026-08-28', '2026-09-02')).toBe('28 Aug – 2 Sep');
    expect(formatRange('2026-08-28', '')).toBe('');
  });
});
