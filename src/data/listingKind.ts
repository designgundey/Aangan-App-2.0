import type { StringKey } from '@/i18n';

/**
 * What a listing type lets you *do*.
 *
 * Mirrors `frontend/src/components/listing-detail/cta.ts`, which is the website's single
 * definition of the same thing. The app had no equivalent: every card said "Book", which is how
 * a jeep ended up with a seat-reservation flow and a café had no screen at all.
 *
 * The three behaviours are the business, not a UI preference:
 *
 *   book     — a homestay or a driver. 1 Darjeeling records the booking, free of charge, and
 *              makes the introduction. A driver's button still says "Talk to driver", because that is
 *              what the traveller is buying.
 *   contact  — a shop, a café, an event. Never booked online. Call, message, walk in.
 *   explore  — a tourist spot or a species. Editorial content with nothing to transact.
 */

export type ListingKind = 'book' | 'contact' | 'explore';

type Behaviour = {
  kind: ListingKind;
  /** The primary action's label. */
  ctaKey: StringKey;
  /** Unit shown beside the price, where a price means anything. */
  unitKey?: StringKey;
  /** Heading over the contact block. "Reach the host" is wrong words on a café. */
  contactTitleKey: StringKey;
  contactNoteKey: StringKey;
};

const BEHAVIOUR: Record<string, Behaviour> = {
  homestay: {
    kind: 'book',
    ctaKey: 'ctaBookNow',
    unitKey: 'perHead',
    contactTitleKey: 'contactHost',
    contactNoteKey: 'contactHostNote',
  },
  driver: {
    kind: 'book',
    // The website's booking button says "Book now" for every bookable listing (ReserveSection).
    ctaKey: 'ctaBookNow',
    unitKey: 'perDay',
    contactTitleKey: 'contactDriver',
    contactNoteKey: 'contactDriverNote',
  },
  guide: {
    kind: 'book',
    ctaKey: 'ctaBookNow',
    unitKey: 'perDay',
    contactTitleKey: 'contactGuide',
    contactNoteKey: 'contactGuideNote',
  },
  cafe: {
    kind: 'contact',
    ctaKey: 'ctaVisitCafe',
    contactTitleKey: 'contactPlace',
    contactNoteKey: 'contactPlaceNote',
  },
  shop: {
    kind: 'contact',
    ctaKey: 'ctaVisitShop',
    contactTitleKey: 'contactPlace',
    contactNoteKey: 'contactPlaceNote',
  },
  event: {
    kind: 'contact',
    ctaKey: 'ctaJoinEvent',
    contactTitleKey: 'contactOrganiser',
    contactNoteKey: 'contactOrganiserNote',
  },
  spot: {
    kind: 'explore',
    ctaKey: 'ctaExplore',
    contactTitleKey: 'contactGettingThere',
    contactNoteKey: 'contactGettingThereNote',
  },
  biodiversity: {
    kind: 'explore',
    ctaKey: 'ctaLearnMore',
    contactTitleKey: 'contactGettingThere',
    contactNoteKey: 'contactGettingThereNote',
  },
};

/** Anything unrecognised is treated as editorial: show it, offer directions, transact nothing. */
const FALLBACK: Behaviour = {
  kind: 'explore',
  ctaKey: 'ctaExplore',
  contactTitleKey: 'contactGettingThere',
  contactNoteKey: 'contactGettingThereNote',
};

export function behaviourFor(type: string | undefined): Behaviour {
  return (type && BEHAVIOUR[type]) || FALLBACK;
}

export const isBookable = (type?: string) => behaviourFor(type).kind === 'book';
export const isContactable = (type?: string) => behaviourFor(type).kind === 'contact';

/** A café has premises; a driver does not. Only the former is worth walking to. */
export function hasPremises(type: string | undefined): boolean {
  // Drivers and guides come to the traveller; neither has premises to walk to.
  return type !== 'driver' && type !== 'guide';
}
