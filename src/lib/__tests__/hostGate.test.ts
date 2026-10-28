import { hostGate } from '../hostGate';

const ready = { id: 'p1', planActive: true, planLive: true, kycStatus: 'verified' };

describe('hostGate', () => {
  it('lets a paid, live, verified host add a listing', () => {
    expect(hostGate(ready)).toBeNull();
  });

  it('sends someone with no host profile to join', () => {
    expect(hostGate(null)).toBe('join');
  });

  it('sends a draft that never reached the server back to setup, not to a payment that cannot work', () => {
    expect(hostGate({ planActive: false })).toBe('setup');
  });

  it('asks for the ₹499 registration once the host exists on the server', () => {
    expect(hostGate({ ...ready, planActive: false })).toBe('pay');
  });

  it('asks a lapsed host to renew', () => {
    expect(hostGate({ ...ready, planLive: false })).toBe('renew');
  });

  it('asks a paid host to finish verification', () => {
    expect(hostGate({ ...ready, kycStatus: 'pending' })).toBe('verify');
  });

  it('has no server steps in the offline demo', () => {
    expect(hostGate({ planActive: true }, { apiEnabled: false })).toBeNull();
  });
});
