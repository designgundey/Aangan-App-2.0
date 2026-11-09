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
