import { kycDocLabel, kycStateLabel } from '../kycLabels';

// A stand-in for t() that echoes the key, so the test pins which string is chosen.
const t = (key: string) => `<${key}>`;

describe('kycStateLabel', () => {
  it('maps every backend status to its own string, never the raw word', () => {
    expect(kycStateLabel(t as never, 'none')).toBe('<kycState_none>');
    expect(kycStateLabel(t as never, 'partial')).toBe('<kycState_partial>');
    expect(kycStateLabel(t as never, 'submitted')).toBe('<kycState_submitted>');
    expect(kycStateLabel(t as never, 'verified')).toBe('<kycState_verified>');
  });

  it('treats a missing status as not started', () => {
    expect(kycStateLabel(t as never, undefined)).toBe('<kycState_none>');
    expect(kycStateLabel(t as never, null)).toBe('<kycState_none>');
  });

  it('shows a status the server adds later as-is rather than guessing a label', () => {
    expect(kycStateLabel(t as never, 'on_hold')).toBe('on_hold');
  });
});

describe('kycDocLabel', () => {
  it('maps each document status', () => {
    expect(kycDocLabel(t as never, 'pending')).toBe('<kycDoc_pending>');
    expect(kycDocLabel(t as never, 'approved')).toBe('<kycDoc_approved>');
    expect(kycDocLabel(t as never, 'rejected')).toBe('<kycDoc_rejected>');
  });

  it('falls back to the raw word for an unknown status', () => {
    expect(kycDocLabel(t as never, 'expired')).toBe('expired');
  });
});
