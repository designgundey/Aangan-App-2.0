import { fixMediaUrl } from '../mediaUrl';

describe('fixMediaUrl', () => {
  it('keeps the first origin when the server joined several with commas', () => {
    expect(
      fixMediaUrl('https://1darjeeling.in,https://aaganerp.in/one-darjeeling/44928dda.jpg'),
    ).toBe('https://1darjeeling.in/one-darjeeling/44928dda.jpg');
  });

  it('leaves a well-formed URL alone', () => {
    const url = 'https://1darjeeling.in/one-darjeeling/14e9e10f.jpeg';
    expect(fixMediaUrl(url)).toBe(url);
  });

  it('leaves a comma in a path or query alone', () => {
    const url = 'https://example.com/a,b.jpg';
    expect(fixMediaUrl(url)).toBe(url);
  });

  it('passes through empty values', () => {
    expect(fixMediaUrl(null)).toBeNull();
    expect(fixMediaUrl(undefined)).toBeUndefined();
    expect(fixMediaUrl('')).toBe('');
  });
});
