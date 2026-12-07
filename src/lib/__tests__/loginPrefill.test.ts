import { clearLoginPrefill, readLoginPrefill, setLoginPrefill } from '../loginPrefill';

describe('loginPrefill (website ConsentCheck readLoginPrefill)', () => {
  afterEach(clearLoginPrefill);

  it('hands the host wizard number and tick to the sign-in screen', () => {
    setLoginPrefill({ phone: '+91 98832 41067', agreed: true });
    expect(readLoginPrefill()).toEqual({ phone: '9883241067', agreed: true });
  });

  it('is empty when nothing was handed over, and after it is cleared', () => {
    expect(readLoginPrefill()).toEqual({ phone: undefined, agreed: false });
    setLoginPrefill({ phone: '9883241067', agreed: true });
    clearLoginPrefill();
    expect(readLoginPrefill()).toEqual({ phone: undefined, agreed: false });
  });
});
