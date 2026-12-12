import { MAX_PHOTOS, withCover, withMorePhoto, withoutCover, withoutMorePhoto } from '../setupForm';

describe('cover and more photos are separate slots', () => {
  it('adding more photos first leaves the cover slot empty', () => {
    expect(withMorePhoto([], 'a')).toEqual(['', 'a']);
    expect(withMorePhoto(['', 'a'], 'b')).toEqual(['', 'a', 'b']);
  });
  it('setting the cover keeps the more photos', () => {
    expect(withCover(['', 'a', 'b'], 'c')).toEqual(['c', 'a', 'b']);
    expect(withCover([], 'c')).toEqual(['c']);
    expect(withCover(['old', 'a'], 'new')).toEqual(['new', 'a']);
  });
  it('removing the cover never moves a more photo into it', () => {
    expect(withoutCover(['c', 'a', 'b'])).toEqual(['', 'a', 'b']);
    expect(withoutCover(['c'])).toEqual([]);
  });
  it('removing a more photo keeps the cover', () => {
    expect(withoutMorePhoto(['c', 'a', 'b'], 0)).toEqual(['c', 'b']);
    expect(withoutMorePhoto(['', 'a'], 0)).toEqual([]);
  });
  it('stops at the cap', () => {
    const full = ['c', ...Array.from({ length: MAX_PHOTOS - 1 }, (_, i) => `p${i}`)];
    expect(withMorePhoto(full, 'x')).toBe(full);
  });
});
