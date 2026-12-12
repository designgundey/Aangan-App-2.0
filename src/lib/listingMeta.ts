import type { Icon } from 'phosphor-react-native';
import { Bank } from 'phosphor-react-native/src/icons/Bank';
import { Binoculars } from 'phosphor-react-native/src/icons/Binoculars';
import { Bread } from 'phosphor-react-native/src/icons/Bread';
import { Camera } from 'phosphor-react-native/src/icons/Camera';
import { Car } from 'phosphor-react-native/src/icons/Car';
import { Check } from 'phosphor-react-native/src/icons/Check';
import { Clock } from 'phosphor-react-native/src/icons/Clock';
import { Coffee } from 'phosphor-react-native/src/icons/Coffee';
import { CreditCard } from 'phosphor-react-native/src/icons/CreditCard';
import { Fire } from 'phosphor-react-native/src/icons/Fire';
import { ForkKnife } from 'phosphor-react-native/src/icons/ForkKnife';
import { GasPump } from 'phosphor-react-native/src/icons/GasPump';
import { Gift } from 'phosphor-react-native/src/icons/Gift';
import { House } from 'phosphor-react-native/src/icons/House';
import { Leaf } from 'phosphor-react-native/src/icons/Leaf';
import { Mountains } from 'phosphor-react-native/src/icons/Mountains';
import { MusicNote } from 'phosphor-react-native/src/icons/MusicNote';
import { Package } from 'phosphor-react-native/src/icons/Package';
import { Park } from 'phosphor-react-native/src/icons/Park';
import { Signpost } from 'phosphor-react-native/src/icons/Signpost';
import { PawPrint } from 'phosphor-react-native/src/icons/PawPrint';
import { ShieldCheck } from 'phosphor-react-native/src/icons/ShieldCheck';
import { Storefront } from 'phosphor-react-native/src/icons/Storefront';
import { Suitcase } from 'phosphor-react-native/src/icons/Suitcase';
import { Sun } from 'phosphor-react-native/src/icons/Sun';
import { Tag } from 'phosphor-react-native/src/icons/Tag';
import { Ticket } from 'phosphor-react-native/src/icons/Ticket';
import { Translate } from 'phosphor-react-native/src/icons/Translate';
import { Tree } from 'phosphor-react-native/src/icons/Tree';
import { Users } from 'phosphor-react-native/src/icons/Users';
import { WifiHigh } from 'phosphor-react-native/src/icons/WifiHigh';

/**
 * "What this place offers" and "Meet your host", worked out exactly as the website does
 * (frontend/src/lib/listingMeta.ts), so the same listing reads the same in both.
 */

export type Offer = { Icon: Icon; label: string };

type Source = {
  type?: string;
  tags?: string[];
  extras?: Record<string, unknown>;
  provider_id?: string;
  provider_verified?: boolean;
  title?: string;
};

const TAG_OFFERS: { match: RegExp; Icon: Icon; label: string }[] = [
  { match: /wifi|internet/i, Icon: WifiHigh, label: 'Wi-Fi' },
  { match: /meals?-?included|breakfast|kitchen/i, Icon: ForkKnife, label: 'Home-cooked meals' },
  { match: /bakery|pastr/i, Icon: Bread, label: 'Fresh bakery' },
  { match: /tea|first-flush/i, Icon: Leaf, label: 'Darjeeling tea' },
  { match: /mountain-view|views?|viewpoint|sunrise/i, Icon: Sun, label: 'Mountain views' },
  { match: /forest|garden|tea-estate/i, Icon: Tree, label: 'Garden & forest setting' },
  { match: /family|group/i, Icon: Users, label: 'Good for families & groups' },
  { match: /heritage|monastery|spiritual/i, Icon: Bank, label: 'Heritage site' },
  { match: /wildlife|endangered|birdlife|state-animal|vulnerable|endemic/i, Icon: PawPrint, label: 'Wildlife spotting' },
  { match: /cultural|gorkha|tibetan|festival|lights/i, Icon: MusicNote, label: 'Cultural experience' },
  { match: /sightseeing|tour|full-day/i, Icon: Signpost, label: 'Guided sightseeing' },
  { match: /multi-lingual/i, Icon: Translate, label: 'Multi-lingual host' },
  { match: /transfer|airport|long-distance/i, Icon: Suitcase, label: 'Airport & long-distance transfers' },
  { match: /crafts|handwoven|artisan|souvenirs|cooperative/i, Icon: Gift, label: 'Local handmade goods' },
  { match: /cozy|peaceful|quiet/i, Icon: Fire, label: 'Quiet & cosy' },
  { match: /photo|iconic/i, Icon: Camera, label: 'Photo spot' },
  { match: /conservation|flora|spring|amphibian/i, Icon: Binoculars, label: 'Nature & conservation' },
];

const TYPE_OFFERS: Record<string, Offer[]> = {
  homestay: [
    { Icon: House, label: 'Family-run home' },
    { Icon: ForkKnife, label: 'Home-cooked meals' },
    { Icon: Fire, label: 'Hot water & heating' },
    { Icon: WifiHigh, label: 'Wi-Fi' },
    { Icon: Mountains, label: 'Hill views' },
    { Icon: Park, label: 'Parking on site' },
  ],
  driver: [
    { Icon: Car, label: 'Well-kept vehicle' },
    { Icon: ShieldCheck, label: 'Verified local driver' },
    { Icon: Translate, label: 'Speaks Nepali, Hindi & English' },
    { Icon: Clock, label: 'Flexible full-day hire' },
    { Icon: GasPump, label: 'Fuel & tolls included' },
    { Icon: Suitcase, label: 'Luggage space' },
  ],
  guide: [
    { Icon: ShieldCheck, label: 'Local guide' },
    { Icon: Signpost, label: 'Routes planned for you' },
    { Icon: Translate, label: 'Speaks the local languages' },
    { Icon: Camera, label: 'Knows the photo spots' },
  ],
  shop: [
    { Icon: Storefront, label: 'Locally owned' },
    { Icon: Package, label: 'Made in Darjeeling' },
    { Icon: CreditCard, label: 'UPI & cards accepted' },
    { Icon: Gift, label: 'Gift wrapping' },
  ],
  cafe: [
    { Icon: Coffee, label: 'Coffee & Darjeeling tea' },
    { Icon: ForkKnife, label: 'Full menu' },
    { Icon: WifiHigh, label: 'Wi-Fi' },
    { Icon: Users, label: 'Walk-ins welcome' },
  ],
  event: [
    { Icon: Ticket, label: 'Open to visitors' },
    { Icon: MusicNote, label: 'Live music & dance' },
    { Icon: ForkKnife, label: 'Food stalls' },
    { Icon: Camera, label: 'Photo-friendly' },
  ],
  biodiversity: [
    { Icon: Binoculars, label: 'Best seen with a guide' },
    { Icon: Tree, label: 'Protected habitat' },
    { Icon: PawPrint, label: 'Observe from a distance' },
  ],
  spot: [
    { Icon: Camera, label: 'Photo spot' },
    { Icon: Mountains, label: 'Panoramic views' },
    { Icon: Signpost, label: 'Easy to reach by taxi' },
  ],
};

export const prettyTag = (tag: string) => tag.replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : [];

/** The host's own amenities first, then what the tags say, topped up with the type's usual ones. */
export function offersFor(item: Source, max = 8): Offer[] {
  const out: Offer[] = [];
  const seen = new Set<string>();
  const push = (o: Offer) => {
    if (!seen.has(o.label)) {
      seen.add(o.label);
      out.push(o);
    }
  };
  strings(item.extras?.amenities).forEach((label) => {
    const rule = TAG_OFFERS.find((r) => r.match.test(label));
    push({ Icon: rule?.Icon ?? Check, label });
  });
  (item.tags ?? []).forEach((tag) => {
    const rule = TAG_OFFERS.find((r) => r.match.test(tag));
    push(rule ? { Icon: rule.Icon, label: rule.label } : { Icon: Tag, label: prettyTag(tag) });
  });
  if (item.extras?.home_delivery === true) push({ Icon: Package, label: 'Home delivery' });
  (TYPE_OFFERS[item.type ?? 'homestay'] ?? []).forEach(push);
  return out.slice(0, max);
}

export type Host = {
  /** False for a team-added listing with no host on record: "Meet your host" is left out. */
  known: boolean;
  name: string;
  initial: string;
  verified: boolean;
  bio: string;
  languages: string[];
  avatar: string;
};

/** "Meet your host". Seeded listings have no host record, so the copy stays general for them. */
export function hostFor(item: Source): Host {
  const e = item.extras ?? {};
  const isRealProvider = !!item.provider_id && item.provider_id !== 'admin-seed-provider';
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : '');
  const name = text(e.host_name) || (isRealProvider ? item.title ?? '' : '');
  const languages = strings(e.languages);
  return {
    known: !!name,
    name,
    initial: name.charAt(0).toUpperCase(),
    verified: !!item.provider_verified,
    bio:
      text(e.host_bio) ||
      'This home is run by a Darjeeling family who live on site and look after guests themselves.',
    languages: languages.length ? languages : ['Nepali', 'Hindi', 'English'],
    avatar: text(e.host_avatar),
  };
}

/** The host's own photos (extras.images), in order, without repeats. */
export function stayImagesFor(item: Source): string[] {
  return [...new Set(strings(item.extras?.images))];
}

/** A driver's routes, as the website reads them (lib/routeFares.ts normalizeRoutes). */
export type RouteFare = { route: string; price: number; unit: 'trip' | 'day' };

export function routesFor(item: Source): RouteFare[] {
  const raw = item.extras?.routes;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry): RouteFare[] => {
    if (typeof entry === 'string') {
      const route = entry.trim();
      return route ? [{ route, price: 0, unit: 'trip' }] : [];
    }
    if (entry && typeof entry === 'object') {
      const e = entry as Record<string, unknown>;
      const route = typeof e.route === 'string' ? e.route.trim() : '';
      if (!route) return [];
      const price = Number(e.price);
      return [{ route, price: Number.isFinite(price) && price > 0 ? price : 0, unit: e.unit === 'day' ? 'day' : 'trip' }];
    }
    return [];
  });
}

/** Visitor information an admin wrote for a tourist spot (lib/listingContent.ts spotInfoFor). */
export function spotInfoFor(item: Source) {
  const e = item.extras ?? {};
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
  const info = {
    highlights: strings(e.highlights),
    timings: text(e.timings),
    entryFee: text(e.entry_fee),
    bestTime: text(e.best_time),
    altitude: text(e.altitude),
    howToReach: text(e.how_to_reach),
  };
  return { ...info, has: !!(info.timings || info.entryFee || info.bestTime || info.altitude || info.howToReach) };
}
