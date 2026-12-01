import { normalizeRoutes, routesCoverTrip, tripMatch } from '../routeFares';

// Same cases as the website's frontend/src/lib/routeFares.test.ts.
describe('tripMatch', () => {
  const runs = normalizeRoutes(['Bagdogra Airport (IXB) ↔ Darjeeling', { route: 'Darjeeling ↔ Gangtok', price: 3500, unit: 'trip' }]);

  it('covers a trip on one of the routes, either direction', () => {
    expect(tripMatch(runs, 'Bagdogra', 'Darjeeling')).toBe('covers');
    expect(tripMatch(runs, 'Darjeeling', 'Bagdogra Airport (IXB)')).toBe('covers');
  });

  it('does not join two routes into a third trip', () => {
    expect(tripMatch(runs, 'Gangtok', 'Bagdogra')).toBe('no');
  });

  it('says unlisted for a driver with no routes, instead of hiding them', () => {
    expect(routesCoverTrip([], 'NJP', 'Darjeeling')).toBe(false);
    expect(tripMatch(normalizeRoutes(undefined), 'NJP', 'Darjeeling')).toBe('unlisted');
  });
});

describe('trip search knows the other names of a stop (persona test 2026-11-09)', () => {
  const fare = (route: string) => [{ route, price: 2500, unit: 'trip' as const }];
  it('finds NJP under New Jalpaiguri, Siliguri and short forms', () => {
    for (const r of ['New Jalpaiguri → Darjeeling', 'Siliguri to Darjeeling', 'NJP Station - Darj', 'NJP-DJ']) {
      expect(tripMatch(fare(r), 'NJP', 'Darjeeling')).toBe('covers');
    }
  });
  it('keeps different places apart', () => {
    expect(tripMatch(fare('Bagdogra airport drop to Darjeeling'), 'NJP', 'Darjeeling')).toBe('no');
    expect(tripMatch(fare('Djamboree to Kalimpong'), 'Darjeeling', 'Kalimpong')).toBe('no');
  });
});

describe('the sign-up route "Full day hire" names no place', () => {
  it('a driver with only it has listed no routes', () => {
    const day = [{ route: 'Full day hire', price: 2500, unit: 'day' as const }];
    expect(tripMatch(day, 'NJP', 'Darjeeling')).toBe('unlisted');
    expect(tripMatch([...day, { route: 'Gangtok ↔ Lachung', price: 0, unit: 'trip' as const }], 'NJP', 'Darjeeling')).toBe('no');
  });
});
