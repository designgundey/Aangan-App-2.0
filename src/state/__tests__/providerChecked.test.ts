import { INITIAL, reducer } from '../store';

// Audit 2026-11-08: the host dashboard decided "no business" from a stored profile before the
// launch's server check had answered, and sent live hosts to the sign-up. `providerChecked` is
// what the dashboard now waits for; it must start false on every launch.
describe('providerChecked', () => {
  it('starts false', () => {
    expect(INITIAL.providerChecked).toBe(false);
  });

  it('is false again after hydrating, even if an older save said true', () => {
    const hydrated = reducer(INITIAL, { type: 'hydrate', payload: { providerChecked: true, signedIn: true } });
    expect(hydrated.hydrated).toBe(true);
    expect(hydrated.signedIn).toBe(true);
    expect(hydrated.providerChecked).toBe(false);
  });

  it('is true after signing out, so nothing waits on a business that cannot be asked about', () => {
    const state = reducer(reducer(INITIAL, { type: 'hydrate', payload: {} }), { type: 'signOut' });
    expect(state.providerChecked).toBe(true);
  });

  it('turns true once the launch has asked the server', () => {
    const state = reducer(reducer(INITIAL, { type: 'hydrate', payload: {} }), { type: 'providerChecked' });
    expect(state.providerChecked).toBe(true);
  });
});
