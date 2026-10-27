import { renewalState } from '../hostPlan';

const now = Date.parse('2026-10-27T00:00:00.000Z');
const inDays = (n: number) => new Date(now + n * 24 * 60 * 60 * 1000).toISOString();

describe('renewalState', () => {
  it('is closed for most of the year', () => {
    expect(renewalState({ planActive: true, planLive: true, planExpiresAt: inDays(200) }, now)).toBe('closed');
    expect(renewalState({ planActive: true, planLive: true, planExpiresAt: inDays(31) }, now)).toBe('closed');
  });

  it('opens in the last 30 days', () => {
    expect(renewalState({ planActive: true, planLive: true, planExpiresAt: inDays(30) }, now)).toBe('open');
    expect(renewalState({ planActive: true, planLive: true, planExpiresAt: inDays(1) }, now)).toBe('open');
  });

  it('is lapsed once the year has ended, by the server flag or by the date', () => {
    expect(renewalState({ planActive: true, planLive: false, planExpiresAt: inDays(-3) }, now)).toBe('lapsed');
    expect(renewalState({ planActive: true, planLive: true, planExpiresAt: inDays(-1) }, now)).toBe('lapsed');
  });

  it('is closed for a host who has not registered, or with no expiry to go on', () => {
    expect(renewalState({ planActive: false, planLive: false, planExpiresAt: null }, now)).toBe('closed');
    expect(renewalState({ planActive: true, planLive: true, planExpiresAt: null }, now)).toBe('closed');
  });
});
