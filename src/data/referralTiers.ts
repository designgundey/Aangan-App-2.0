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
    range: '0 to 4 referrals',
    perFriend: 'Each referral: 10% off your next homestay',
    perks: [
      'Rewards start with your 1st referral',
      'Complimentary welcome tea at check-in',
      'All earned rewards valid for 6 months',
    ],
    accent: '#2C5E3B',
    tint: '#EFF6F1',
  },
  {
    id: 'bronze',
    name: 'Bronze',
    min: 5,
    range: '5 referrals',
    perFriend: 'Each referral: 15% off your next stay',
    perks: [
      'Complimentary organic breakfast on stays',
      'Priority early check-in & late checkout',
      'Exclusive Bronze Explorer profile badge',
    ],
    accent: '#A0522D',
    tint: '#FAF1E8',
  },
  {
    id: 'silver',
    name: 'Silver',
    min: 15,
    range: '15 referrals',
    perFriend: 'Each referral: 20% off your next stay',
    perks: [
      'Free authentic local meal once per trip',
      'Complimentary hill station cab pickup voucher',
      '6 additional months of 1 Darjeeling Pass',
    ],
    accent: '#64748B',
    tint: '#F1F5F9',
  },
  {
    id: 'gold',
    name: 'Gold',
    min: 30,
    range: '30 referrals',
    perFriend: 'Each referral: 25% off your next stay',
    perks: [
      '1 free extra night on any 2-night booking',
      'Free guided tea estate & cultural walk',
      '1 full year of 1 Darjeeling Pass included',
    ],
    accent: '#D97706',
    tint: '#FEF3C7',
  },
  {
    id: 'platinum',
    name: 'Platinum',
    min: 50,
    range: '50+ referrals',
    perFriend: 'Each referral: 30% off your next stay',
    perks: [
      '1 complimentary luxury night stay yearly',
      'VIP peak-season priority reservation line',
      '1 Darjeeling Pass free for lifetime',
    ],
    accent: '#0284C7',
    tint: '#E0F2FE',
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
