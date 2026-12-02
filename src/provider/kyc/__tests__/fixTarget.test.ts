import { fixListingId, isFixPart } from '../fixTarget';

const done = { id: 'a', description: 'A warm homestay above the tea gardens.', image: 'x.jpg', price: 1500 };

describe('fixListingId', () => {
  it('opens the first listing still missing that part', () => {
    const bare = { id: 'b', description: 'short', image: '', price: 0 };
    expect(fixListingId('description', [done, bare])).toBe('b');
    expect(fixListingId('photos', [done, bare])).toBe('b');
    expect(fixListingId('price', [done, bare])).toBe('b');
  });

  it('counts a gallery as photos', () => {
    expect(fixListingId('photos', [{ id: 'c', image: '', images: ['p.jpg'] }, { id: 'd' }])).toBe('d');
  });

  it('falls back to the first listing, and to null with none', () => {
    expect(fixListingId('price', [done, { ...done, id: 'e' }])).toBe('a');
    expect(fixListingId('price', [])).toBeNull();
    expect(fixListingId('price', [{ price: 0 }])).toBeNull();
  });

  it('knows which checklist keys it handles', () => {
    expect(isFixPart('photos')).toBe(true);
    expect(isFixPart('location')).toBe(false);
  });
});
