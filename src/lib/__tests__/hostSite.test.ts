import { moveSection, shownSections, siteForm, sitePatch, siteOrder } from '../hostSite';

describe('host page layout (profile.site)', () => {
  it('keeps every section once, adding any left out in the default order', () => {
    expect(siteOrder(['photos', 'about', 'photos', 'banner'])).toEqual(['photos', 'about', 'offers', 'services', 'reviews']);
    expect(siteOrder(undefined)).toEqual(['offers', 'services', 'about', 'photos', 'reviews']);
  });

  it('leaves out hidden sections but never reviews', () => {
    expect(shownSections({ order: ['reviews', 'offers'], hidden: ['offers', 'reviews'] })).toEqual(['reviews', 'services', 'about', 'photos']);
    expect(shownSections(null)).toEqual(['offers', 'services', 'about', 'photos', 'reviews']);
  });

  it('builds the form from what is saved, dropping anything unknown', () => {
    expect(siteForm({ tagline: 'Tea views', hidden: ['reviews', 'photos', 'x'], order: ['about'] })).toEqual({
      tagline: 'Tea views', notice: '', order: ['about', 'offers', 'services', 'photos', 'reviews'], hidden: ['photos'], featured: '',
    });
    expect(siteForm('nonsense').order).toHaveLength(5);
  });

  it('sends trimmed words and a featured listing only when one is picked', () => {
    const form = siteForm({ tagline: '  Momos since 1998 ' });
    expect(sitePatch(form)).not.toHaveProperty('featured');
    expect(sitePatch({ ...form, featured: 'l1' })).toMatchObject({ tagline: 'Momos since 1998', featured: 'l1' });
  });

  it('moves a section by one and stops at either end', () => {
    const order = siteOrder([]);
    expect(moveSection(order, 'about', -1)).toEqual(['offers', 'about', 'services', 'photos', 'reviews']);
    expect(moveSection(order, 'offers', -1)).toBe(order);
    expect(moveSection(order, 'reviews', 1)).toBe(order);
  });
});
