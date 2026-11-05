import { hostPointsRows, travellerPointsRows } from '../pointsRules';

describe('how points work', () => {
  it('lists every traveller rule the server sends, with what was earned', () => {
    const rows = travellerPointsRows(
      { completedTrip: 50, review: 20, referral: 100, profileComplete: 50, pass: 25 },
      { trips: 100, reviews: 20 },
    );
    expect(rows.map((r) => r.points)).toEqual([50, 20, 100, 50, 25]);
    expect(rows[0]).toMatchObject({ label: 'each finished trip', earned: 100 });
  });
  it('lists the host rules, with the 5-star amount replacing the normal one', () => {
    const rows = hostPointsRows({ completedBooking: 50, review: 10, fiveStarReview: 20, verified: 100, profileComplete: 50 });
    expect(rows).toHaveLength(5);
    expect(rows[2].label).toBe('each 5-star review (instead of 10)');
  });
  it('shows nothing for an older server that sends no rules', () => {
    expect(travellerPointsRows(undefined)).toEqual([]);
    expect(hostPointsRows(undefined)).toEqual([]);
  });
});
