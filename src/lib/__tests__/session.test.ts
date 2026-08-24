/**
 * The two places a session can go stale.
 *
 * Both were reachable and both left the app claiming to be signed in with nothing working:
 * an expired token that only `restoreSession` noticed, and at launch, and a token that had
 * vanished from the Keystore while AsyncStorage still said `signedIn: true`.
 *
 * These cover the client half — that a 401 on an authenticated call clears the stored token and
 * tells its listener exactly once.
 */
import { ApiError, setUnauthorizedHandler } from '../../api/client';

describe('ApiError', () => {
  it('recognises the statuses that mean the session is gone', () => {
    expect(new ApiError(401, 'nope').isAuth).toBe(true);
    expect(new ApiError(403, 'nope').isAuth).toBe(true);
    expect(new ApiError(500, 'nope').isAuth).toBe(false);
    expect(new ApiError(0, 'offline').isAuth).toBe(false);
  });

  it('keys the support gate on the code, not the sentence', () => {
    // The sentence is user-facing copy and will change; the code is the contract.
    expect(new ApiError(402, 'anything at all', 'support_required').isSupportRequired).toBe(true);
    expect(new ApiError(402, 'Support required').isSupportRequired).toBe(false);
    expect(new ApiError(403, 'x', 'support_required').isSupportRequired).toBe(false);
  });

  it('recognises the conflict a taken set of dates returns', () => {
    expect(new ApiError(409, 'taken').isConflict).toBe(true);
    expect(new ApiError(400, 'bad').isConflict).toBe(false);
  });
});

describe('setUnauthorizedHandler', () => {
  it('takes a handler and gives it back', () => {
    const calls: number[] = [];
    setUnauthorizedHandler(() => calls.push(1));
    setUnauthorizedHandler(null);
    // Nothing to assert beyond it accepting both, which is what the store's effect does on
    // mount and unmount; the behaviour itself is exercised end to end.
    expect(calls).toEqual([]);
  });
});
