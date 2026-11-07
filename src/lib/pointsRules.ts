/**
 * "How points work": every way to earn Aangan Points, what it is worth, and what the person has
 * earned from it so far. Built from the server's points_rules / points_breakdown, the same as the
 * website (frontend/src/components/PointsRules.tsx), so the app can never list different numbers
 * from what the server counts. Empty when an older server sends no rules.
 */
export type PointsRow = { label: string; points: number; earned?: number };

type TravellerRules = Partial<Record<'completedTrip' | 'review' | 'referral' | 'profileComplete' | 'pass', number>>;
type TravellerEarned = Partial<Record<'trips' | 'reviews' | 'referrals' | 'profile' | 'pass', number>>;
type HostRules = Partial<Record<'completedBooking' | 'review' | 'fiveStarReview' | 'verified' | 'profileComplete', number>>;
type HostEarned = Partial<Record<'bookings' | 'reviews' | 'verified' | 'profile', number>>;

const keep = (rows: (PointsRow | null)[]) => rows.filter((r): r is PointsRow => r !== null);

export function travellerPointsRows(rules?: TravellerRules, earned?: TravellerEarned): PointsRow[] {
  if (!rules) return [];
  return keep([
    rules.completedTrip != null ? { label: 'each finished trip', points: rules.completedTrip, earned: earned?.trips } : null,
    rules.review != null ? { label: 'each review you write', points: rules.review, earned: earned?.reviews } : null,
    rules.referral != null ? { label: 'each friend who joins with your code', points: rules.referral, earned: earned?.referrals } : null,
    rules.profileComplete != null ? { label: 'completing your profile (once)', points: rules.profileComplete, earned: earned?.profile } : null,
    rules.pass != null ? { label: 'taking the aangan pass (once)', points: rules.pass, earned: earned?.pass } : null,
  ]);
}

/** A 5-star review earns its own amount, not review + bonus. */
export function hostPointsRows(rules?: HostRules, earned?: HostEarned): PointsRow[] {
  if (!rules) return [];
  return keep([
    rules.completedBooking != null ? { label: 'each finished booking', points: rules.completedBooking, earned: earned?.bookings } : null,
    rules.review != null ? { label: 'each guest review', points: rules.review, earned: earned?.reviews } : null,
    rules.fiveStarReview != null ? { label: `each 5-star review (instead of ${rules.review ?? 0})`, points: rules.fiveStarReview } : null,
    rules.verified != null ? { label: 'getting verified (once)', points: rules.verified, earned: earned?.verified } : null,
    rules.profileComplete != null ? { label: 'completing your profile (once)', points: rules.profileComplete, earned: earned?.profile } : null,
  ]);
}
