import { ApiError } from '@/api/client';
import { checkoutFailure, nextStepAfterCreate } from '../bookingApproval';

describe('booking approval (board: Book > Waiting for approval)', () => {
  it('keeps a request for the host when the server says it waits for them', () => {
    expect(nextStepAfterCreate({ awaiting_host: true }, true)).toBe('request');
  });
  it('checks out straight away when no host has to accept (curated listings)', () => {
    expect(nextStepAfterCreate({ awaiting_host: false }, true)).toBe('checkout');
    // An older server sends no flag: behave as before.
    expect(nextStepAfterCreate({}, true)).toBe('checkout');
  });
  it('never checks out a booking the screen did not ask to confirm', () => {
    expect(nextStepAfterCreate({ awaiting_host: false }, false)).toBe('request');
  });

  it('reads 409 awaiting_host as "keep the request", never as a cancellation', () => {
    const err = new ApiError(409, "The host hasn't accepted this request yet.", 'awaiting_host');
    expect(err.isAwaitingHost).toBe(true);
    expect(checkoutFailure(err)).toBe('request');
  });
  it('tells the other checkout failures apart', () => {
    expect(checkoutFailure(new ApiError(402, 'Pay the fee', 'fee_required'))).toBe('fee');
    expect(checkoutFailure(new ApiError(409, 'These dates have already gone'))).toBe('released');
    expect(checkoutFailure(new ApiError(0, 'Network request failed'))).toBe('unknown');
    expect(checkoutFailure(new ApiError(500, 'Server error'))).toBe('fail');
    expect(checkoutFailure(new Error('boom'))).toBe('fail');
  });
  it('402 fee_required opens the fee sheet and no failure ever cancels the booking (website useBookingFlow)', () => {
    expect(checkoutFailure(new ApiError(402, 'Pay the fee', 'fee_required'))).toBe('fee');
    // A 402 without the code is an ordinary refusal, shown as it is.
    expect(checkoutFailure(new ApiError(402, 'Payment required'))).toBe('fail');
    for (const e of [new ApiError(400, 'x'), new ApiError(403, 'x'), new ApiError(500, 'x'), new Error('x'), 'x']) {
      expect(checkoutFailure(e)).not.toBe('cancel');
    }
  });
  it('only a 409 with the awaiting_host code counts as waiting for the host', () => {
    expect(new ApiError(409, 'taken').isAwaitingHost).toBe(false);
    expect(new ApiError(400, 'x', 'awaiting_host').isAwaitingHost).toBe(false);
  });
});
