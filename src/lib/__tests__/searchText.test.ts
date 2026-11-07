import { describeSearch } from '../searchText';

describe('what the search understood', () => {
  it('names the kind of place, the budget and the order', () => {
    expect(describeSearch({ type: 'driver', max_price: 2500, cheapest_first: true, terms: [], corrected: null }))
      .toEqual(['Drivers', 'under \u20b92,500', 'cheapest first']);
  });
  it('does not repeat the category the screen is already on', () => {
    expect(describeSearch({ type: 'homestay', max_price: null, terms: [], corrected: null }, 'homestay')).toEqual([]);
  });
});
