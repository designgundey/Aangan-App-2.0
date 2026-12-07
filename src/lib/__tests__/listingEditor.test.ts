import { rowsFrom, rowsOut } from '../pricedRows';
import { listingEditMissing, listingSavePrice, roomsFromSaved, roomsPayload } from '../setupForm';

describe('rowsOut keeps a changed row photo', () => {
  it('puts a new photo first in the photo list the row carries, so the server keeps it', () => {
    const [row] = rowsFrom([{ name: 'Deluxe', price: 2000, unit: 'night', photo: 'https://x/old.jpg', photos: ['https://x/old.jpg', 'https://x/b.jpg'] }], 'name', 'night');
    const [out] = rowsOut([{ ...row, photo: 'https://x/new.jpg' }]) as Record<string, unknown>[];
    expect(out.photo).toBe('https://x/new.jpg');
    expect(out.photos).toEqual(['https://x/new.jpg', 'https://x/b.jpg']);
  });

  it('sends an unchanged row back as it was', () => {
    const saved = { name: 'Deluxe', price: 2000, unit: 'night', photo: 'https://x/a.jpg', photos: ['https://x/a.jpg', 'https://x/b.jpg'], occ: 2 };
    expect(rowsOut(rowsFrom([saved], 'name', 'night'))).toEqual([saved]);
  });

  it('leaves a row with no photo list alone', () => {
    const [row] = rowsFrom([{ name: 'Momo', price: 120, unit: 'plate' }], 'name', 'plate');
    expect(rowsOut([{ ...row, photo: 'https://x/m.jpg' }])).toEqual([{ name: 'Momo', price: 120, unit: 'plate', photo: 'https://x/m.jpg' }]);
  });
});

describe('rooms in the listing editor', () => {
  it('sends a replaced room photo as the cover', () => {
    const [room] = roomsFromSaved([{ name: 'Deluxe', price: 2000, unit: 'night', occ: 2, photo: 'https://x/a.jpg', photos: ['https://x/a.jpg', 'https://x/b.jpg'] }]);
    const photos = ['https://x/new.jpg', ...(room.photos ?? []).filter((p) => p !== 'https://x/a.jpg')];
    const [out] = roomsPayload([{ ...room, photos }]);
    expect(out.photo).toBe('https://x/new.jpg');
    expect(out.photos).toEqual(['https://x/new.jpg', 'https://x/b.jpg']);
  });

  it('keeps per person, sleeps, extra mattress, bed, bath, food and Full', () => {
    const saved = { name: 'Family', price: 900, unit: 'night', per_person: true, occ: 3, extra_beds: 1, extra_bed_price: 300, bed: 'family', bath: 'attached', food: 'breakfast', available: false, photos: [] };
    expect(roomsPayload(roomsFromSaved([saved]))).toEqual([saved]);
  });
});

describe('listingEditMissing (the website listing page save rule)', () => {
  it('needs only a name, a place and a description', () => {
    expect(listingEditMissing({ name: 'A', location: 'B', description: 'C' })).toEqual([]);
  });

  it('names what is empty', () => {
    expect(listingEditMissing({ name: ' ', location: '', description: '' })).toEqual([
      'setupMissingName',
      'setupMissingLocation',
      'setupMissingDescription',
    ]);
  });
});

describe('listingSavePrice', () => {
  it('takes the cheapest priced offer', () => {
    expect(listingSavePrice([0, 1800, 1200], 999)).toBe(1200);
  });

  it('keeps the host price when nothing is priced (a driver with no priced route)', () => {
    expect(listingSavePrice([0], 2500)).toBe(2500);
    expect(listingSavePrice([], 0)).toBe(0);
  });
});
