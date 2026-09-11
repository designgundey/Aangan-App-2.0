import { sizedForPhone } from '@/components/Photo';

/**
 * Rewriting an image URL is a good way to make every photo in the app disappear at once, so the
 * rule is pinned: touch Cloudinary upload URLs that carry no transformation of their own, and
 * nothing else.
 */
describe('sizedForPhone', () => {
  it('asks Cloudinary for a phone-sized image', () => {
    expect(
      sizedForPhone('https://res.cloudinary.com/drgb8w8ak/image/upload/v1784109903/tigerhill_mcmhxp.webp')
    ).toBe(
      'https://res.cloudinary.com/drgb8w8ak/image/upload/w_800,q_auto,f_auto/v1784109903/tigerhill_mcmhxp.webp'
    );
  });

  it('leaves a URL that already carries a transformation alone', () => {
    // Someone tuned this by hand; overriding it would silently undo their choice.
    const tuned = 'https://res.cloudinary.com/drgb8w8ak/image/upload/c_fill,h_200/v1/x.webp';
    expect(sizedForPhone(tuned)).toBe(tuned);
  });

  it('passes through other hosts untouched', () => {
    for (const uri of [
      'https://1darjeeling.in/one-darjeeling/14e9e10f.jpeg',
      'https://images.unsplash.com/photo-1542880941-1abfea46bba6',
      'https://images.pexels.com/photos/103875/pexels-photo-103875.jpeg',
      'https://miro.medium.com/v2/resize:fit:1100/format:webp/1.jpeg',
    ]) {
      expect(sizedForPhone(uri)).toBe(uri);
    }
  });

  it('passes through a Cloudinary URL that is not an image upload', () => {
    const raw = 'https://res.cloudinary.com/drgb8w8ak/video/upload/v1/clip.mp4';
    expect(sizedForPhone(raw)).toBe(raw);
  });

  it('handles a missing URL, which is the common case for a listing with no photo', () => {
    expect(sizedForPhone(undefined)).toBeUndefined();
    expect(sizedForPhone('')).toBe('');
  });
});
