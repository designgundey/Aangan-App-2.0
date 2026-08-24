import { canContact, normalisePhone } from '../contact';

/**
 * The phone number is the product.
 *
 * 1 Darjeeling's whole offer is introducing a traveller to a provider, and these functions decide
 * whether that introduction can be made and what number it is made to. Staging providers store
 * bare ten-digit numbers ("6200301989"), so the country code has to be added before wa.me sees
 * one — a wa.me link without it opens a chat with the wrong country, silently.
 */

describe('normalisePhone', () => {
  it('keeps an E.164 number as it is', () => {
    expect(normalisePhone('+919876543210')).toBe('+919876543210');
  });

  it('strips the punctuation providers type', () => {
    expect(normalisePhone('+91 98765 43210')).toBe('+919876543210');
    expect(normalisePhone('098765-43210')).toBe('09876543210');
  });

  it('accepts a bare ten-digit subscriber number', () => {
    expect(normalisePhone('6200301989')).toBe('6200301989');
  });

  it('rejects anything too short to dial', () => {
    expect(normalisePhone('12345')).toBeNull();
    expect(normalisePhone('')).toBeNull();
    expect(normalisePhone('   ')).toBeNull();
    expect(normalisePhone(null)).toBeNull();
    expect(normalisePhone(undefined)).toBeNull();
  });

  it('rejects a number that is only punctuation', () => {
    expect(normalisePhone('---- ----')).toBeNull();
  });
});

describe('canContact', () => {
  it('is true only for a number that can actually be dialled', () => {
    // The two numbers real staging providers have published.
    expect(canContact('6200301989')).toBe(true);
    expect(canContact('9876543215')).toBe(true);
    // A provider row with no contact line — the UI must offer no button at all.
    expect(canContact(null)).toBe(false);
    expect(canContact('')).toBe(false);
  });
});
