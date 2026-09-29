/**
 * The referral tiers shown on the Refer and earn screen.
 *
 * Display only, for now: the backend records who joined with whose code (that count decides the
 * tier here) but has no tiers, vouchers or redemption. Nothing below is paid out yet.
 *
 * Every reward is funded by aangan, not by hosts: a host is paid their full price and aangan
 * covers the discount or perk. Guests pay hosts directly, so when redemption is built the value
 * has to reach the guest from aangan's side (a credit or refund, or aangan paying the host the
 * difference). It cannot be taken off a price aangan never collects.
 */

export type TierId = 'wanderer' | 'bronze' | 'silver' | 'gold' | 'platinum';

export type ReferralTier = {
  id: TierId;
  name: string;
  /** Friends needed to reach this tier. */
  min: number;
  /** How the threshold reads on its card. */
  range: string;
  /** What each friend earns at this tier. */
  perFriend: string;
  perks: string[];
  /** The tier's accent: its icon ring, and the tint of its card when it is yours. */
  accent: string;
  tint: string;
};

export const REFERRAL_TIERS: ReferralTier[] = [
  {
    id: 'wanderer',
    name: 'Wanderer',
    min: 0,
    range: '0 to 4 friends',
    perFriend: 'Each friend: 10% off your next stay',
    perks: ['Rewards start with your first friend', 'Welcome tea at your next check-in', 'Every reward valid for six months'],
    accent: '#6B7C74',
    tint: '#F1F3F0',
  },
  {
    id: 'bronze',
    name: 'Bronze',
    min: 5,
    range: '5 friends',
    perFriend: 'Each friend: 15% off your next stay',
    perks: ['Free breakfast on every stay you book', 'Early check-in and late checkout', 'Bronze badge on your profile'],
    accent: '#A0522D',
    tint: '#FBF3E6',
  },
  {
    id: 'silver',
    name: 'Silver',
    min: 15,
    range: '15 friends',
    perFriend: 'Each friend: 20% off your next stay',
    perks: ['Free lunch or dinner, once per trip', 'Free station pickup, twice a year', 'Six extra months of pass, free'],
    accent: '#5E6E7E',
    tint: '#F0F3F6',
  },
  {
    id: 'gold',
    name: 'Gold',
    min: 30,
    range: '30 friends',
    perFriend: 'Each friend: 25% off your next stay',
    perks: ['Free extra night on a two-night stay', 'A free guided experience each trip', 'A full year of pass, free'],
    accent: '#C8921A',
    tint: '#FDF6E3',
  },
  {
    id: 'platinum',
    name: 'Platinum',
    min: 50,
    range: '50 friends or more',
    perFriend: 'Each friend: 30% off your next stay',
    perks: ['One free night a year at a partner stay', 'Peak-season priority booking', 'Pass free for life'],
    accent: '#3F6F8C',
    tint: '#EEF4F8',
  },
];

/**
 * Where a friend count puts someone: their tier, the next one, and how far along they are.
 * A negative or fractional count (bad data off the wire) is treated as the whole number below it.
 */
export function tierFor(joined: number): {
  tier: ReferralTier;
  next: ReferralTier | null;
  /** 0..1 progress from this tier's threshold to the next; 1 at the top tier. */
  progress: number;
} {
  const count = Math.max(0, Math.floor(Number.isFinite(joined) ? joined : 0));
  let index = 0;
  REFERRAL_TIERS.forEach((t, i) => {
    if (count >= t.min) index = i;
  });
  const tier = REFERRAL_TIERS[index];
  const next = REFERRAL_TIERS[index + 1] ?? null;
  const progress = next ? (count - tier.min) / (next.min - tier.min) : 1;
  return { tier, next, progress: Math.min(1, Math.max(0, progress)) };
}
