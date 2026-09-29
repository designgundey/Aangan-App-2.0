import { REFERRAL_TIERS, tierFor } from '../../data/referralTiers';

describe('tierFor', () => {
  it('starts everyone as a Wanderer', () => {
    const { tier, next, progress } = tierFor(0);
    expect(tier.id).toBe('wanderer');
    expect(next?.id).toBe('bronze');
    expect(progress).toBe(0);
  });

  it('moves up exactly at each threshold', () => {
    expect(tierFor(4).tier.id).toBe('wanderer');
    expect(tierFor(5).tier.id).toBe('bronze');
    expect(tierFor(14).tier.id).toBe('bronze');
    expect(tierFor(15).tier.id).toBe('silver');
    expect(tierFor(30).tier.id).toBe('gold');
    expect(tierFor(50).tier.id).toBe('platinum');
  });

  it('measures progress from this tier to the next', () => {
    // Bronze runs 5 → 15, so 7 friends is 2 of 10 of the way.
    expect(tierFor(7).progress).toBeCloseTo(0.2);
    expect(tierFor(7).next?.id).toBe('silver');
  });

  it('is full and has no next tier at the top', () => {
    const { tier, next, progress } = tierFor(120);
    expect(tier.id).toBe('platinum');
    expect(next).toBeNull();
    expect(progress).toBe(1);
  });

  it('treats bad counts as zero rather than throwing', () => {
    expect(tierFor(-3).tier.id).toBe('wanderer');
    expect(tierFor(NaN).tier.id).toBe('wanderer');
  });

  it('lists the tiers in ascending order', () => {
    const mins = REFERRAL_TIERS.map((t) => t.min);
    expect([...mins].sort((a, b) => a - b)).toEqual(mins);
  });
});
