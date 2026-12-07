import { optionKey, optionLabel, optionSlug } from '@/lib/optionLabel';

describe('optionLabel (website lib/optionLabel.ts)', () => {
  it('slugs a value the website way', () => {
    expect(optionSlug('Darjeeling ↔ Gangtok (Sikkim)')).toBe('darjeeling_gangtok_sikkim');
    expect(optionSlug('NJP Station ↔ Darjeeling')).toBe('njp_station_darjeeling');
  });
  it('translates a known route and leaves a host-typed one as written', () => {
    expect(optionKey('Bagdogra Airport ↔ Darjeeling')).toBe('b3OptBagdogra');
    const t = (k: string) => `T:${k}`;
    expect(optionLabel(t, 'Darjeeling ↔ Kalimpong')).toBe('T:b3OptKalimpong');
    expect(optionLabel(t, 'Ghum to Mirik shortcut')).toBe('Ghum to Mirik shortcut');
  });
});
