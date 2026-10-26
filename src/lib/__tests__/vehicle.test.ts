import { formatVehicleNumber, normaliseVehicleNumber } from '../vehicle';

describe('normaliseVehicleNumber', () => {
  it('accepts ordinary plates in any spacing or case', () => {
    expect(normaliseVehicleNumber('WB 74 A 1234')).toBe('WB74A1234');
    expect(normaliseVehicleNumber('wb74a1234')).toBe('WB74A1234');
    expect(normaliseVehicleNumber('WB-74-A-1234')).toBe('WB74A1234');
    expect(normaliseVehicleNumber('WB 76 1234')).toBe('WB761234');
  });

  it('accepts the Bharat series', () => {
    expect(normaliseVehicleNumber('22 BH 1234 AA')).toBe('22BH1234AA');
  });

  it('rejects fragments and nonsense', () => {
    for (const bad of ['', '  ', 'WB74', '1234', 'HELLO WORLD', 'WB74A12345678']) {
      expect(normaliseVehicleNumber(bad)).toBeNull();
    }
    expect(normaliseVehicleNumber(null)).toBeNull();
    expect(normaliseVehicleNumber(undefined)).toBeNull();
  });
});

describe('formatVehicleNumber', () => {
  it('spaces a plate the way it is written on the vehicle', () => {
    expect(formatVehicleNumber('WB74A1234')).toBe('WB 74 A 1234');
    expect(formatVehicleNumber('WB761234')).toBe('WB 76 1234');
    expect(formatVehicleNumber('22BH1234AA')).toBe('22 BH 1234 AA');
  });

  it('returns something it cannot read unchanged', () => {
    expect(formatVehicleNumber('???')).toBe('???');
  });
});
