/**
 * The referral tiers shown on the Refer and earn screen.
 *
 * What is real: the backend records who joined with whose code (that count decides the tier here)
 * and issues one percentage voucher per referral, at the `perFriend` rate below, which the guest
 * can apply on a booking. Vouchers do not expire. Everything under `perks` is aspirational and is
 * not issued by anything; the Refer screen says so.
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
  /**
   * The tier's own colour (its medal, ring, dots and the tint of its card when it is yours), or null
   * for the person's theme accent. The metal tiers keep fixed colours on purpose: bronze, silver, gold
   * and platinum are the tier's identity, the same in every theme and mode, like a medal. The card
   * tint is mixed from this colour and the theme's surface on the Refer screen, so it follows dark mode.
   */
  accent: string | null;
};

export const REFERRAL_TIERS: ReferralTier[] = [
  {
    id: 'wanderer',
    name: 'Wanderer',
    min: 0,
    range: '0 to 4 referrals',
    perFriend: 'Each referral: 10% off your next stay',
    perks: [
      'Rewards start from your first referral',
      'Welcome tea at your next check-in',
      'Rewards stay valid until you use them',
    ],
    // The first tier wears the person's own accent.
    accent: null,
  },
  {
    id: 'bronze',
    name: 'Bronze',
    min: 5,
    range: '5 referrals',
    perFriend: 'Each referral: 15% off your next stay',
    perks: [
      'Free breakfast on stays you book',
      'Early check-in and late checkout, when the host can',
      'Bronze badge on your profile',
    ],
    accent: '#A0522D', // metal colour, tier identity (data)
  },
  {
    id: 'silver',
    name: 'Silver',
    min: 15,
    range: '15 referrals',
    perFriend: 'Each referral: 20% off your next stay',
    perks: [
      'A free local meal once per trip',
      'Free station pickup, twice a year',
      'Six extra months on your pass',
    ],
    accent: '#64748B', // metal colour, tier identity (data)
  },
  {
    id: 'gold',
    name: 'Gold',
    min: 30,
    range: '30 referrals',
    perFriend: 'Each referral: 25% off your next stay',
    perks: [
      'A free extra night on any two-night stay',
      'A free guided tea estate walk each trip',
      'A year of pass, free',
    ],
    accent: '#C8921A', // metal colour, tier identity (data)
  },
  {
    id: 'platinum',
    name: 'Platinum',
    min: 50,
    range: '50 or more referrals',
    perFriend: 'Each referral: 30% off your next stay',
    perks: [
      'One free night a year at a partner stay',
      'Priority booking in peak season',
      'Pass free for life',
    ],
    accent: '#3F6F8C', // metal colour, tier identity (data)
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
