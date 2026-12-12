import {
  addOwnOffer,
  capPrice,
  describeListing,
  inListingRegion,
  listedItems,
  listedRooms,
  listingMissing,
  nameProblem,
  offerLabels,
  roomsCapacity,
  setupStepsFor,
  startingPrice,
  stepProblem,
  wizardExtras,
  type ListingInput,
  type WizardAnswers,
} from '../setupForm';

const complete: ListingInput = {
  name: 'Riya Cafe',
  location: 'Chowrasta',
  pin: { latitude: 27.0447, longitude: 88.2677 },
  description: 'Momos and hot butter tea',
  price: '150',
};

describe('listingMissing', () => {
  it('is empty for a complete listing', () => {
    expect(listingMissing(complete)).toEqual([]);
  });

  it('asks for a map pin, and takes one anywhere in India', () => {
    expect(listingMissing({ ...complete, pin: null })).toEqual(['setupMissingPin']);
    expect(listingMissing({ ...complete, pin: { latitude: 15.5527, longitude: 73.7517 } })).toEqual([]);
    expect(listingMissing({ ...complete, pin: { latitude: 37.422, longitude: -122.084 } })).toEqual(['setupMissingPin']);
  });

  it('wants a description long enough to read and a whole price from ₹100', () => {
    expect(listingMissing({ ...complete, description: 'Too short' })).toEqual(['setupMissingDescription']);
    for (const price of ['', '0', '-5', 'abc', '50', '1500.5', '200000']) {
      expect(listingMissing({ ...complete, price })).toEqual(['setupMissingPrice']);
    }
  });
});

describe('the wizard steps', () => {
  it('asks the website questions in its order', () => {
    expect(setupStepsFor('homestay')).toEqual(['type', 'place', 'name', 'extras', 'price', 'review']);
    expect(setupStepsFor('driver')).toEqual(['type', 'place', 'name', 'extras', 'price', 'review']);
    expect(setupStepsFor('cafe')).toEqual(['type', 'place', 'name', 'extras', 'menu', 'review']);
    expect(setupStepsFor('shop')).toEqual(['type', 'place', 'name', 'extras', 'menu', 'review']);
  });
});

const answers: WizardAnswers = {
  role: 'homestay',
  agreed: true,
  pin: { latitude: 27.04, longitude: 88.26 },
  name: 'Dorje Homestay',
  phone: '9876543210',
  price: '',
  rooms: [{ name: 'Standard room', price: '1500', occ: '2' }],
  menu: [],
};

describe('stepProblem', () => {
  it('needs I Agree on the type step', () => {
    expect(stepProblem('type', { ...answers, agreed: false })).toBe('agree');
    expect(stepProblem('type', answers)).toBe('');
  });

  it('takes a pin anywhere in India, not outside it', () => {
    expect(stepProblem('place', { ...answers, pin: null })).toBe('noPlace');
    expect(stepProblem('place', { ...answers, pin: { latitude: 19.07, longitude: 72.87 } })).toBe('');
    expect(stepProblem('place', { ...answers, pin: { latitude: 51.5, longitude: -0.12 } })).toBe('outside');
  });

  it('holds the name to the server rule, then the number', () => {
    expect(stepProblem('name', { ...answers, name: '  ' })).toBe('nameEmpty');
    expect(stepProblem('name', { ...answers, name: 'op' })).toBe('nameShort');
    expect(stepProblem('name', { ...answers, name: 'asdfgh qwerty' })).toBe('nameMash');
    expect(stepProblem('name', { ...answers, name: 'a'.repeat(121) })).toBe('nameLong');
    expect(stepProblem('name', { ...answers, phone: '12345' })).toBe('phone');
    expect(stepProblem('name', answers)).toBe('');
  });

  it('prices a homestay by its rooms', () => {
    expect(stepProblem('price', { ...answers, rooms: [{ name: 'A', price: '' }] })).toBe('needRoom');
    expect(stepProblem('price', { ...answers, rooms: [{ name: 'A', price: '50', occ: '2' }] })).toBe('priceRange');
    expect(stepProblem('price', { ...answers, rooms: [{ name: 'A', price: '900', occ: '' }] })).toBe('needSleeps');
    expect(stepProblem('price', { ...answers, rooms: [{ name: 'A', price: '900', occ: '2', extraPrice: '60000' }] })).toBe('priceRange');
    expect(stepProblem('price', answers)).toBe('');
  });

  it('prices a driver or guide by the day', () => {
    const driver = { ...answers, role: 'driver' };
    expect(stepProblem('price', { ...driver, price: '' })).toBe('noPrice');
    expect(stepProblem('price', { ...driver, price: '60000' })).toBe('priceRange');
    expect(stepProblem('price', { ...driver, price: '3000' })).toBe('');
  });

  it('wants one priced dish or item', () => {
    expect(stepProblem('menu', { ...answers, role: 'cafe' })).toBe('needDish');
    expect(stepProblem('menu', { ...answers, role: 'shop', menu: [{ name: 'Tea', price: '' }] })).toBe('needItem');
    expect(stepProblem('menu', { ...answers, role: 'shop', menu: [{ name: 'Tea', price: '200' }] })).toBe('');
  });
});

describe('names', () => {
  it('lets non-Latin names through on length alone', () => {
    expect(nameProblem('दार्जिलिंग होमस्टे', 120)).toBeNull();
  });
});

describe('prices', () => {
  it('keeps digits and caps at ₹50,000', () => {
    expect(capPrice('1,500')).toBe('1500');
    expect(capPrice('90000')).toBe('50000');
  });
});

describe('rooms', () => {
  it('puts up priced rooms only, names an unnamed one, and keeps what it sleeps and has', () => {
    const rooms = listedRooms(
      [
        { name: '', price: '1200', occ: '3', extra: 1, extraPrice: '300', bed: 'double', perPerson: true, photos: ['a', 'b'] },
        { name: 'Attic', price: '' },
      ],
      (n) => `Room ${n}`
    );
    expect(rooms).toEqual([
      { name: 'Room 1', price: 1200, unit: 'night', per_person: true, occ: 3, extra_beds: 1, extra_bed_price: 300, bed: 'double', photos: ['a', 'b'], photo: 'a' },
    ]);
    expect(roomsCapacity(rooms)).toBe(4);
  });

  it('counts no capacity when a room never said what it sleeps', () => {
    expect(roomsCapacity([{ name: 'A', occ: 2 }, { name: 'B' }])).toBe(0);
  });
});

describe('offers', () => {
  const label = (k: string) => ({ stays_0: 'Home cooked food', stays_2: 'Wi-Fi' } as Record<string, string>)[k] ?? k;
  it('adds a typed offer once, never a copy of a ready-made one', () => {
    expect(addOwnOffer([], '  Mountain   view ', ['stays_0'], label)).toEqual(['Mountain view']);
    expect(addOwnOffer(['Mountain view'], 'mountain VIEW', ['stays_0'], label)).toEqual(['Mountain view']);
    expect(addOwnOffer([], 'home cooked food', ['stays_0'], label)).toEqual([]);
  });

  it('reads the ticked chips first, then the typed ones', () => {
    expect(offerLabels('homestay', ['Garden', 'stays_2', 'stays_0'], label)).toEqual(['Home cooked food', 'Wi-Fi', 'Garden']);
  });
});

describe('the sign-up payload', () => {
  const words = { offer: (k: string) => k.toUpperCase(), dayRoute: 'Full day hire', dayService: 'Day tour', roomN: (n: number) => `Room ${n}` };

  it('sends a homestay its rooms and how many it sleeps', () => {
    const extras = wizardExtras({ ...answers, photos: ['p1'], offers: ['stays_1'], hostName: 'Dorje' }, words);
    expect(extras).toEqual({
      host_name: 'Dorje',
      images: ['p1'],
      amenities: ['STAYS_1'],
      contact_phone: '9876543210',
      rooms: [{ name: 'Standard room', price: 1500, unit: 'night', occ: 2 }],
      capacity: 2,
    });
  });

  it('sends a driver a day route and a guide a day tour', () => {
    expect(wizardExtras({ ...answers, role: 'driver', price: '3000', photos: [], offers: [], hostName: '' }, words)).toEqual({
      images: [], tags: [], contact_phone: '9876543210', routes: [{ route: 'Full day hire', price: 3000, unit: 'day' }],
    });
    expect(wizardExtras({ ...answers, role: 'guide', price: '1200', photos: [], offers: [], hostName: '' }, words).services).toEqual([
      { name: 'Day tour', price: 1200, unit: 'day' },
    ]);
  });

  it('sends a cafe its menu per plate and a shop at most ten goods', () => {
    const menu = [{ name: ' Momo ', price: '120', photo: 'm' }, { name: 'x', price: '' }];
    expect(listedItems('cafe', menu)).toEqual([{ name: 'Momo', price: 120, unit: 'plate', photo: 'm' }]);
    // A dish with two photos sends both, the first still as its main photo.
    expect(listedItems('cafe', [{ name: 'Tea', price: '30', photo: 'a', photo2: 'b' }])).toEqual([{ name: 'Tea', price: 30, unit: 'plate', photo: 'a', photos: ['a', 'b'] }]);
    const goods = Array.from({ length: 12 }, (_, i) => ({ name: `Item ${i}`, price: '10', unit: 'kg' }));
    expect(listedItems('shop', goods)).toHaveLength(10);
    expect(listedItems('shop', goods)[0].unit).toBe('kg');
  });

  it('shows the cheapest price as "from"', () => {
    expect(startingPrice('homestay', { ...answers, rooms: [{ name: 'A', price: '1800' }, { name: 'B', price: '900' }] })).toBe(900);
    expect(startingPrice('cafe', { ...answers, menu: [{ name: 'A', price: '150' }, { name: 'B', price: '60' }] })).toBe(60);
    expect(startingPrice('driver', { ...answers, price: '3000' })).toBe(3000);
  });

  it('writes the description from the answers', () => {
    expect(describeListing('Homestay in Ghum, run by Dorje and listed on aangan.', ['Wi-Fi', 'Parking'])).toBe(
      'Homestay in Ghum, run by Dorje and listed on aangan. Wi-Fi, Parking.'
    );
    expect(inListingRegion({ latitude: 27, longitude: 88 })).toBe(true);
  });
});
