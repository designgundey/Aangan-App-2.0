import { dayDate, fitDays, planCosts, planDate, rupees, stopsOf } from '../plans';

// The same arithmetics as the website's frontend/src/lib/plans.ts.
describe('trip plan arithmetic', () => {
  it('gives one day per night plus one, each starting where the last ended', () => {
    const days = fitDays([{ place: 'Darjeeling', text: 'Arrive' }], 2);
    expect(days).toEqual([
      { place: 'Darjeeling', text: 'Arrive' },
      { place: 'Darjeeling', text: '' },
      { place: 'Darjeeling', text: '' },
    ]);
    expect(fitDays(days, 1)).toHaveLength(2);
  });

  it('lists each place once, in the order the days reach it', () => {
    expect(stopsOf([{ place: 'Ghum', text: '' }, { place: 'Ghum', text: '' }, { place: 'Mirik', text: '' }, { place: '', text: '' }]))
      .toEqual(['Ghum', 'Mirik']);
  });

  it('estimates the stay per night and the car per day shared by the seats; typed numbers win', () => {
    const stay = { id: 's', title: 'S', type: 'homestay', location: 'Ghum', price: 1500, image: '' };
    const driver = { id: 'd', title: 'D', type: 'driver', location: 'Ghum', price: 3000, image: '' };
    const base = { nights: 2, seats: 4, stay, driver, adj: {}, extra: [] };
    const c = planCosts(base);
    expect(c.val.stay).toBe(3000);
    expect(c.val.car).toBe(2250);
    expect(c.total).toBe(5250);
    const typed = planCosts({ ...base, adj: { car: '1000' }, extra: [{ name: 'Permit', amt: '200' }] });
    expect(typed.total).toBe(3000 + 1000 + 200);
  });

  it('writes rupees and dates as the cards do', () => {
    expect(rupees(125000)).toBe('₹1,25,000');
    expect(rupees(999)).toBe('₹999');
    expect(rupees(null)).toBe('₹0');
    expect(planDate('2026-12-12')).toBe('12 Dec');
    expect(dayDate('2026-12-12', 1)).toBe('Sun, 13 Dec');
    expect(dayDate(null, 0)).toBe('');
  });
});
