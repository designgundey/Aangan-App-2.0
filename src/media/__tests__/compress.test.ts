import { base64Bytes, resizeFor } from '../compress';

describe('resizeFor', () => {
  it('brings the long side down to the limit, keeping the shape', () => {
    expect(resizeFor(4000, 3000, 1600)).toEqual({ width: 1600 });
    expect(resizeFor(3000, 4000, 1600)).toEqual({ height: 1600 });
  });

  it('never enlarges a small photo', () => {
    expect(resizeFor(1200, 900, 1600)).toBeNull();
    expect(resizeFor(1600, 1600, 1600)).toBeNull();
  });

  it('only re-encodes when the size is unknown', () => {
    expect(resizeFor(0, 0, 1600)).toBeNull();
  });
});

describe('base64Bytes', () => {
  it('counts decoded bytes, padding included', () => {
    expect(base64Bytes('YWJj')).toBe(3); // "abc"
    expect(base64Bytes('YWI=')).toBe(2); // "ab"
    expect(base64Bytes('YQ==')).toBe(1); // "a"
  });
});
