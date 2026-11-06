import { groupPhotos, photoKindsFrom } from '../photoGroups';

// Same rule as the website's lib/photoGroups.ts, so a homestay's gallery reads the same on both.
describe('groupPhotos', () => {
  const a = 'https://cdn.example/a.jpg';
  const b = 'https://cdn.example/b.jpg';
  const c = 'https://cdn.example/c.jpg';
  const d = 'https://cdn.example/d.jpg';

  it('puts everything in one "other" group when nothing is labelled', () => {
    expect(groupPhotos([a, b])).toEqual([{ kind: 'other', urls: [a, b] }]);
  });

  it('orders groups front, outside, room, other and keeps gallery order inside each', () => {
    const kinds = { [a]: 'room', [b]: 'front', [c]: 'room', [d]: 'outside' };
    expect(groupPhotos([a, b, c, d], kinds)).toEqual([
      { kind: 'front', urls: [b] },
      { kind: 'outside', urls: [d] },
      { kind: 'room', urls: [a, c] },
    ]);
  });

  it('treats an unknown label as "other"', () => {
    expect(groupPhotos([a, b], { [a]: 'kitchen', [b]: 'front' })).toEqual([
      { kind: 'front', urls: [b] },
      { kind: 'other', urls: [a] },
    ]);
  });
});

describe('photoKindsFrom', () => {
  it('keeps only known labels', () => {
    expect(photoKindsFrom({ 'https://x/1.jpg': 'front', 'https://x/2.jpg': 'pool', 'https://x/3.jpg': 7 })).toEqual({
      'https://x/1.jpg': 'front',
    });
  });

  it('reads nothing from a missing or malformed value', () => {
    expect(photoKindsFrom(undefined)).toEqual({});
    expect(photoKindsFrom(['front'])).toEqual({});
    expect(photoKindsFrom('front')).toEqual({});
  });

  it('fixes a doubled host in the key the same way the photo URL is fixed', () => {
    const broken = 'http://10.0.2.2:9100,http://localhost:9100/media/1.jpg';
    expect(photoKindsFrom({ [broken]: 'room' })).toEqual({ 'http://10.0.2.2:9100/media/1.jpg': 'room' });
    expect(photoKindsFrom({ [broken]: 'room' }, false)).toEqual({ [broken]: 'room' });
  });
});
