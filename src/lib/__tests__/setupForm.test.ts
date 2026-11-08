import { listingMissing, setupMissing, type SetupInput } from '../setupForm';

const complete: SetupInput = {
  name: 'Riya Cafe',
  location: 'Chowrasta',
  pin: { latitude: 27.0447, longitude: 88.2677 },
  description: 'Momos and hot butter tea',
  price: '150',
  upi: 'riya@okbank',
  isDriver: false,
  vehicleNumber: '',
};

describe('setupMissing', () => {
  it('is empty for a complete form', () => {
    expect(setupMissing(complete)).toEqual([]);
  });

  it('asks for a map pin, not just a place name', () => {
    expect(setupMissing({ ...complete, pin: null })).toEqual(['setupMissingPin']);
  });

  it('does not accept a pin outside the service area', () => {
    expect(setupMissing({ ...complete, pin: { latitude: 37.422, longitude: -122.084 } })).toEqual(['setupMissingPin']);
  });

  it('wants a description long enough to read', () => {
    expect(setupMissing({ ...complete, description: 'Too short' })).toEqual(['setupMissingDescription']);
  });

  it('refuses a zero, negative or non-numeric price', () => {
    for (const price of ['', '0', '-5', 'abc', '50', '1500.5', '200000']) {
      expect(setupMissing({ ...complete, price })).toEqual(['setupMissingPrice']);
    }
  });

  it('checks a UPI id that is filled in: it must look like name@bank', () => {
    for (const upi of ['riya', 'riya@', '@okbank', 'ri ya@okbank']) {
      expect(setupMissing({ ...complete, upi })).toEqual(['setupMissingUpi']);
    }
  });

  it('lets the UPI id be left empty, to add later (quick sign-up)', () => {
    expect(setupMissing({ ...complete, upi: '' })).toEqual([]);
    expect(setupMissing({ ...complete, upi: '   ' })).toEqual([]);
  });

  it('asks a driver, and only a driver, for a vehicle number', () => {
    expect(setupMissing({ ...complete, isDriver: true })).toEqual(['setupMissingVehicleNumber']);
    expect(setupMissing({ ...complete, isDriver: true, vehicleNumber: 'WB 74 A 1234' })).toEqual([]);
  });

  it('lists everything missing at once, in the order the form shows it', () => {
    const empty: SetupInput = { ...complete, name: '', location: '', pin: null, description: '', price: '', upi: '' };
    expect(setupMissing(empty)).toEqual([
      'setupMissingName',
      'setupMissingLocation',
      'setupMissingPin',
      'setupMissingDescription',
      'setupMissingPrice',
    ]);
  });
});

describe('listingMissing', () => {
  it('uses the same listing rules as setup, without the payout fields', () => {
    const { upi: _upi, ...listing } = { ...complete, upi: '' };
    expect(listingMissing(listing)).toEqual([]);
    expect(listingMissing({ ...complete, pin: null, price: '0' })).toEqual(['setupMissingPin', 'setupMissingPrice']);
  });
});
