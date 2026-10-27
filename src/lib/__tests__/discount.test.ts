import { payableAmount } from '../discount';

describe('payableAmount', () => {
  it('takes the voucher percentage off', () => {
    expect(payableAmount(3600, 15)).toBe(3060);
  });

  it('is the full price with no voucher', () => {
    expect(payableAmount(3600)).toBe(3600);
    expect(payableAmount(3600, null)).toBe(3600);
    expect(payableAmount(3600, 0)).toBe(3600);
  });

  it('rounds to whole rupees', () => {
    expect(payableAmount(999, 10)).toBe(899);
  });

  it('ignores a percentage outside 0 to 100 and a bad amount', () => {
    expect(payableAmount(1000, -20)).toBe(1000);
    expect(payableAmount(1000, 250)).toBe(0);
    expect(payableAmount(NaN, 10)).toBe(0);
  });
});
