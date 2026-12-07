import { addRecent, fold, hit } from '../hostSearch';

describe('hostSearch (website SearchSheet)', () => {
  it('folds case, accents and punctuation', () => {
    expect(fold("Rabi's Café")).toBe('rabis cafe');
  });

  it('needs every word somewhere in the fields', () => {
    expect(hit('rabis home', "Rabi's Homestay", 'Mirik')).toBe(true);
    expect(hit('rabi mirik', 'Rabi', 'Mirik')).toBe(true);
    expect(hit('rabi kurseong', 'Rabi', 'Mirik')).toBe(false);
    expect(hit('   ', 'Rabi')).toBe(false);
  });

  it('keeps recent searches newest first, without repeats, six at most', () => {
    expect(addRecent(['Tea', 'mirik'], 'Mirik')).toEqual(['Mirik', 'Tea']);
    expect(addRecent(['a', 'b', 'c', 'd', 'e', 'f'], 'g')).toEqual(['g', 'a', 'b', 'c', 'd', 'e']);
    expect(addRecent(['a'], '  ')).toEqual(['a']);
  });
});
