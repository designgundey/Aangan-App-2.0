import AsyncStorage from '@react-native-async-storage/async-storage';
import { getOnboardingAreas } from '@/provider/onboardingAreas';
import { getOnboardingLocationCheck, onboardWithLocationCheck } from '@/provider/onboardingLocation';
import { AppState, Platform } from 'react-native';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useSyncExternalStore,
} from 'react';

import { ApiError, getToken, isApiEnabled, setUnauthorizedHandler, setRequestSide } from '@/api/client';
import { askToSwitch, SwitchAsked } from '@/ag/switchPrompt';
import * as apiEndpoints from '@/api/endpoints';
import { formatPassExpiry, hasPassFor, isLifetimePass } from '@/api/support';
import type { BookingDTO, UserDTO } from '@/api/types';
import { checkoutFailure, stepAfterCreate, stepAfterSend } from '@/lib/bookingApproval';
import { guestCancelMode } from '@/lib/myTrips';
import { createBookingRequest, type BookingRequestDTO } from '@/api/bookingFlow';
import { SEED_HOST_REQUESTS, type ProviderRoleId } from '@/data/content';
import { formatTripDates, nightsBetween } from '@/data/search';
import { bookingAmount } from '@/lib/pricing';
import { fixMediaUrl } from '@/lib/mediaUrl';
import type { GstPayload } from '@/lib/gstin';
import type { TripPlan } from '@/lib/tripPlanner';
import { lastPushToken, notifyBookingConfirmed } from '@/notifications/local';
import { registerPushIfWanted } from '@/notifications/push';

/* ── Types ───────────────────────────────────────────────────────────────── */

export type BookingStatus =
  | 'pending'
  /** The host said yes. Still unpaid, so still not confirmed. */
  | 'accepted'
  | 'confirmed'
  | 'declined'
  | 'ticket'
  | 'cancelled';
export type BookingType = 'stay' | 'ride' | 'walk';

/** A server listing type as the app's booking type: a driver's is a ride, a guide's a walk, else a stay. */
export function bookingTypeOf(listingType: string | null | undefined, fallback?: BookingType): BookingType {
  if (listingType === 'driver') return 'ride';
  if (listingType === 'guide') return 'walk';
  if (listingType === 'homestay') return 'stay';
  return fallback ?? 'stay';
}

export type Booking = {
  id: string;
  /**
   * Host inbox only: whether a pending booking waits for the host's Accept (the server's
   * awaiting_host). False means it waits for the guest's payment, so the host has nothing to answer.
   * Absent from an older server, read as waiting on the host.
   */
  awaitingHost?: boolean;
  type: BookingType;
  /** Provider-facing entity id (stay id, driver id, trail id). */
  subjectId: string;
  title: string;
  subtitle: string;
  providerName: string;
  providerFirstName: string;
  amount: number;
  status: BookingStatus;
  /**
   * The backend listing type this booking was made against — `homestay`, `driver`, and so on.
   * Already carried at runtime (it is spread in from the booking input); declaring it lets the
   * confirmation and cancellation screens say "driver" where they used to say "host".
   */
  listingType?: string;
  code?: string;
  createdAt: number;
  confirmedAt?: number;
  /** Extra detail the provider sees on the request card. */
  room?: string;
  guests?: number;
  dates?: string;
  message?: string;

  /* ── stay bookings ───────────────────────────────────────────────────── */
  /** ISO check-in / check-out. Absent on rides and walks. */
  checkIn?: string;
  checkOut?: string;
  nights?: number;
  cancelledAt?: number;

  /* ── reaching the other party ────────────────────────────────────────── */
  /**
   * The provider's public number, captured when the booking was made. The platform's job is the
   * introduction, so this is the payload of a confirmed booking — not a nicety. Absent on rows
   * restored from the server, which is why the confirmation screen can re-resolve it.
   */
  providerPhone?: string | null;
  /** The listing's map pin, so "Directions" goes to the property rather than to a name search. */
  latitude?: number | null;
  longitude?: number | null;

  /* ── provider view ───────────────────────────────────────────────────── */
  /** The guest, as GET /api/bookings/provider reports them. Absent on the guest's own rows. */
  guestName?: string;
  guestPhone?: string;
  voucherId?: string;
  appliedDiscount?: number;
  /** A driver booking's route (host dashboard km and places). */
  routeName?: string;
  /** A guide booking: the services asked for (board: "Asking for given items"). */
  services?: string[];
  /** Host inbox: the listing's own services with price and unit (a guide's trip message), and where it is. */
  listingServices?: { name: string; price: number; unit?: string }[];
  listingLocation?: string;
  /** Board, after completion: finished trips ask for a review, then a trip story. */
  completed?: boolean;
  reviewed?: boolean;
  /** The traveller asked the host to cancel this confirmed booking; the host has not answered yet. */
  cancelRequested?: boolean;
  /** A ride: where and when (the server's pickup fields), and its days on a day-rate route. */
  pickupPlace?: string | null;
  dropPlace?: string | null;
  pickupTime?: string | null;
  days?: number | null;
  /** How it ended: the host declined the request, or who cancelled it (`host`, `guest`, `system`), and why. */
  declined?: boolean;
  cancelledBy?: string | null;
  cancelReason?: string | null;
  cancelNote?: string | null;
  /** Host inbox: the host-side details the website's booking card reads (server detailFields). */
  host?: HostBookingDetails;
};

/** The host inbox's extra fields for one booking (GET /api/bookings/provider). */
export type HostBookingDetails = {
  acceptedAt?: string | null;
  pickupTime?: string | null;
  pickupPlace?: string | null;
  dropPlace?: string | null;
  days?: number | null;
  cancelReason?: string | null;
  cancelNote?: string | null;
  cancelledBy?: string | null;
  cancelLate?: boolean;
  declined?: boolean;
  cancelRequest?: { reason: string | null; note: string | null; late: boolean } | null;
  cancelRequestKept?: boolean;
  noShowOpen?: boolean;
};

export type AppNotification = {
  id: string;
  /** The booking this is about, when the server said so. */
  refId?: string | null;
  /** The server's event kind (`booking_request`, `booking_confirmed`…), when it sent one. */
  kind?: string;
  /** Where a message from the team leads (lib/notificationLink.ts). */
  link?: string | null;
  icon: string;
  iconTone: 'green' | 'orange';
  title: string;
  body: string;
  at: number;
  unread: boolean;
  accent?: boolean;
};

export type Mode = 'tourist' | 'provider';

export type ProviderProfile = {
  /**
   * The backend's provider id. Absent on a profile that only exists on this device (the demo
   * path). It is what the ₹499 registration payment is referenced against, so the plan cannot be
   * activated server-side without it.
   */
  id?: string;
  role: ProviderRoleId;
  businessName: string;
  location: string;
  upi: string;
  /** The public contact number, as the server holds it. Absent on the demo path. */
  contactPhone?: string;
  /** The saved map pin, and whether a Google Maps link confirmed it. */
  latitude?: number | null;
  longitude?: number | null;
  locationVerified?: boolean;
  /** Mirrors `status === 'active'` on the server: the ₹499 registration has settled. */
  planActive: boolean;
  /**
   * End of the current paid year (₹499 a year, + 18% GST). Undefined on the
   * demo path and before the first payment.
   */
  planExpiresAt?: string | null;
  /**
   * Registered and inside the current year. False once the year ends: the server then hides the
   * host's listings and refuses bookings on them until they renew.
   */
  planLive?: boolean;
  /** The server's own word — 'pending_payment' | 'active' | 'suspended'. */
  status?: string;
  /** Where the KYC checklist stands. The app shows it; uploading is still web-only. */
  kycStatus?: string;
  /**
   * Paid up but waiting on an admin to verify the KYC documents. The server keeps the listings
   * out of the public feed and refuses bookings meanwhile; the app only reflects it.
   */
  approvalPending?: boolean;
  /** A co-owner runs the business; only the main owner pays for the plan. */
  coOwner?: boolean;
  /**
   * The free start: live without paying until the first bookings (server lib/hostGrace.ts).
   * `paused` means new bookings are refused until the host pays. Null once paid.
   */
  grace?: { used: number; limit: number; paused: boolean } | null;
  /** The GST registration the plan was last invoiced to (GET /providers/me), to start the GST step filled in. */
  gstin?: string | null;
  gstLegalName?: string | null;
  /** The host's own name and photo on the business (extras.host_name / host_avatar), for Account in Business mode. */
  hostName?: string | null;
  hostAvatar?: string | null;
};

export type User = {
  /**
   * The backend's user id. Empty until sign-in — and required before the pass can be bought,
   * because `platform_support` is referenced by the payer's own id.
   */
  id: string;
  name: string;
  phone: string;
  city: string;
  monogram: string;
  /** Mirrors the server's column. Null until the user adds one. */
  email: string | null;
  /** Public URL of the profile photo, or null to fall back to the monogram. */
  avatar: string | null;
  /** The account's language (users.language): applied at sign-in, as on the website. */
  language?: string | null;
  interests: string[];
  onboarded: boolean;
  /** Mirrors the server's column. Drives `hasPass` whenever a backend is configured. */
  supportExpiresAt: string | null;
  /** Server role — 'tourist' | 'provider' | 'admin'. Both of the latter skip the support fee. */
  role: string;
  /** True once the ₹1 provider registration settled, which also exempts them from the pass. */
  providerPaid: boolean;
  /** The traveller profile (board: Profile Setup): WhatsApp, gender, age, address, foods, diet... */
  travel: TravelProfile;
};

export type TravelProfile = {
  whatsapp: string | null;
  gender: string | null;
  birthYear: number | null;
  address: string | null;
  pincode: string | null;
  likedFoods: string[];
  travellerType: string | null;
  diet: string | null;
};

export const EMPTY_TRAVEL: TravelProfile = {
  whatsapp: null,
  gender: null,
  birthYear: null,
  address: null,
  pincode: null,
  likedFoods: [],
  travellerType: null,
  diet: null,
};

export type State = {
  hydrated: boolean;
  /** False until a stored session has been checked against the server (or ruled out). */
  sessionChecked: boolean;
  /**
   * True once this launch has asked the server for the host profile (or there was nothing to
   * ask). Never saved: a stored `provider` can be a launch behind (renewed, lapsed, paused), and
   * the host dashboard waits for this before sending someone to the sign-up (audit 2026-11-08).
   */
  providerChecked: boolean;
  /** True while signed in to the backend. Always false when running on seed content. */
  signedIn: boolean;
  user: User;
  hasPass: boolean;
  /** A paid pass is for life. False for no pass and for time-limited access (a referral reward). */
  passLifetime: boolean;
  passUntil: string;
  mode: Mode;
  provider: ProviderProfile | null;
  bookings: Booking[];
  notifications: AppNotification[];
  referrals: number;
  vouchers: import('@/api/types').VoucherDTO[];
  /** Listing ids the signed-in guest has saved. Mirrors GET /api/favorites/ids. */
  savedIds: string[];
  /** Bookings against this provider's listings, from GET /api/bookings/provider. */
  providerRequests: Booking[];
  /** `accepted` is host-agreed but still waiting on the guest to pay. */
  providerStats: { total: number; confirmed: number; pending: number; accepted: number; revenue: number };
  /** True once the provider inbox has been read from the server at least once. */
  providerLive: boolean;
  /**
   * Itineraries the traveller saved from the trip planner. Device-owned: the backend has no
   * model for them, so they survive sign-out like the rest of what is local to this phone.
   */
  plans: TripPlan[];
};

/* ── Initial state ───────────────────────────────────────────────────────── */

/**
 * Whether the bundled demo content is in play. False as soon as a backend is configured: with a
 * server, everything a traveller sees belongs to their account.
 */
const SEED_STATE = !isApiEnabled();

/**
 * The identity a device carries before anyone signs in.
 *
 * With a backend configured this is deliberately blank. It used to be the bundled demo persona
 * in every build, and because `signOut` resets to it and the profile screen renders it
 * unconditionally, signing out replaced your details with a fabricated name and a
 * real-looking phone number presented as your own — which a first-time user also saw before
 * they had ever logged in. The demo persona now only exists where it means something: the
 * no-server demo, which has no account to sign into in the first place.
 */
const ANON_USER = {
  id: '',
  name: '',
  phone: '',
  city: '',
  monogram: '',
  email: null as string | null,
  avatar: null as string | null,
  interests: [] as string[],
  onboarded: false,
  supportExpiresAt: null,
  role: 'tourist' as const,
  providerPaid: false,
  travel: EMPTY_TRAVEL,
};

const DEMO_USER = {
  ...ANON_USER,
  name: 'Aanya Sharma',
  phone: '+91 98832 41067',
  city: 'Kolkata',
  monogram: 'A',
};

export const INITIAL: State = {
  hydrated: false,
  sessionChecked: false,
  providerChecked: false,
  signedIn: false,
  user: SEED_STATE ? DEMO_USER : ANON_USER,
  hasPass: false,
  passLifetime: false,
  passUntil: '9 Nov 2027',
  mode: 'tourist',
  provider: null,
  // Demo furniture, and only that. A signed-in traveller's trips and activity are the account's,
  // so these are empty whenever a backend is configured — a seeded ticket for a walk with a
  // hardcoded guide used to sit in My Trips beside real confirmed bookings.
  bookings: SEED_STATE
    ? [
        {
          id: 'seed-walk',
          type: 'walk',
          subjectId: 'rhodo',
          title: 'Rhododendron walk · Tiger Hill',
          subtitle: '2 spots · guide Dawa · ₹700 paid',
          providerName: 'Dawa Sherpa',
          providerFirstName: 'Dawa',
          amount: 700,
          status: 'ticket',
          createdAt: Date.now() - 86_400_000,
          dates: 'Sat 6 AM',
        },
      ]
    : [],
  notifications: SEED_STATE
    ? [
        {
          id: 'seed-referral',
          icon: '🎁',
          iconTone: 'green',
          title: 'Referral reward unlocked!',
          body: 'Riya joined with your code — you both got +3 months pass',
          at: Date.now() - 86_400_000,
          unread: true,
        },
        {
          id: 'seed-reminder',
          icon: '🌺',
          iconTone: 'green',
          title: 'Reminder: Rhododendron walk',
          body: 'Sat 6 AM · Tiger Hill gate · carry a jacket',
          at: Date.now() - 82_800_000,
          unread: false,
        },
      ]
    : [],
  referrals: SEED_STATE ? 2 : 0,
  vouchers: [],
  savedIds: [],
  providerRequests: [],
  providerStats: { total: 0, confirmed: 0, pending: 0, accepted: 0, revenue: 0 },
  providerLive: false,
  plans: [],
};

/* ── Actions ─────────────────────────────────────────────────────────────── */

type Action =
  | { type: 'hydrate'; payload: Partial<State> }
  /** The server's bookings merged in (syncBookings). Not `hydrate`, which also resets providerChecked. */
  | { type: 'setBookings'; payload: Booking[] }
  | { type: 'setUser'; payload: Partial<User> }
  | { type: 'setInterests'; payload: string[] }
  | { type: 'buyPass' }
  /** Adopts a user row from the server as the source of truth, pass status included. */
  | { type: 'session'; payload: { user: UserDTO } }
  | { type: 'sessionChecked' }
  | { type: 'providerChecked' }
  | { type: 'signOut' }
  | { type: 'setMode'; payload: Mode }
  | { type: 'setReferrals'; payload: number }
  | { type: 'setVouchers'; payload: import('@/api/types').VoucherDTO[] }
  | { type: 'setProvider'; payload: ProviderProfile | null }
  | { type: 'activatePlan' }
  | { type: 'addBooking'; payload: Booking }
  | { type: 'setBookingStatus'; payload: { id: string; status: BookingStatus; code?: string } }
  | { type: 'cancelBooking'; payload: { id: string } }
  | { type: 'setCancelRequested'; payload: { id: string } }
  | { type: 'notify'; payload: AppNotification }
  | { type: 'markAllRead' }
  | { type: 'markRead'; payload: string }
  | { type: 'clearNotification'; payload: string }
  | { type: 'setNotifications'; payload: AppNotification[] }
  | { type: 'setSaved'; payload: string[] }
  | {
      type: 'providerInbox';
      payload: { items: Booking[]; stats: State['providerStats'] };
    }
  | { type: 'toggleSaved'; payload: { id: string; on: boolean } }
  | { type: 'savePlan'; payload: TripPlan }
  | { type: 'deletePlan'; payload: string };

/**
 * A reference for a booking the device made on its own — the bundled demo, which has no server
 * to issue one.
 *
 * It is deliberately never used for a booking that exists on the backend. It used to be: a
 * confirmed server booking with no local record got a fresh `1DJ-` number minted from
 * Math.random(), so the same stay showed a different code after a reinstall or on a second
 * phone, and a host had no way to verify the one a guest showed them. Server bookings now
 * carry the id the server issued.
 */
function localBookingCode(): string {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `1DJ-${n}`;
}

/** The reference a guest shows a host. Short, stable, and the server's own. */
function bookingRef(id: string): string {
  return `1DJ-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

/** Backend booking status → the app's. `pending_payment` is our `pending`. */
function mapStatus(status: string): BookingStatus {
  switch (status) {
    case 'confirmed':
      return 'confirmed';
    case 'accepted':
      return 'accepted';
    case 'cancelled':
      return 'cancelled';
    case 'pending_payment':
    default:
      return 'pending';
  }
}

/** Exported for tests (src/state/__tests__); the app uses it through StoreProvider only. */
/**
 * The reducer, minus updates that change nothing. Every foreground re-reads bookings, the user,
 * the business, saved places, referrals, vouchers and notifications, and each answer arrived as a
 * new array even when it matched what the phone had, so every screen reading the store rendered
 * again, seven times over, and the whole state was written to storage each time. A slice whose
 * content is unchanged keeps its old value; when no slice changed, the state itself is kept.
 */
export function reducer(state: State, action: Action): State {
  const next = reduce(state, action);
  if (next === state) return state;
  let changed = false;
  const out = { ...next } as Record<string, unknown>;
  const before = state as unknown as Record<string, unknown>;
  for (const key of Object.keys(out)) {
    const a = before[key];
    const b = out[key];
    if (a === b) continue;
    if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object' && sameContent(a, b)) {
      out[key] = a;
      continue;
    }
    changed = true;
  }
  if (!changed && Object.keys(before).length === Object.keys(out).length) return state;
  return out as unknown as State;
}

function sameContent(a: unknown, b: unknown): boolean {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'setBookings':
      return { ...state, bookings: action.payload };

    case 'hydrate':
      // providerChecked is about this launch, whatever an older save says.
      return { ...state, ...action.payload, hydrated: true, providerChecked: false };

    case 'setUser': {
      const user = { ...state.user, ...action.payload };
      const first = user.name.trim().charAt(0).toUpperCase();
      return { ...state, user: { ...user, monogram: first || 'A' } };
    }

    case 'setInterests':
      return { ...state, user: { ...state.user, interests: action.payload } };

    // Only reached when no backend is configured — the seed-content demo path. With a server,
    // the pass status arrives on the user row and 'session' below is what sets it.
    case 'buyPass':
      return { ...state, hasPass: true, passLifetime: true };

    case 'session': {
      const dto = action.payload.user;
      const name = dto.name?.trim() || state.user.name;
      return {
        ...state,
        signedIn: true,
        sessionChecked: true,
        user: {
          ...state.user,
          id: dto.id,
          name,
          phone: dto.phone || state.user.phone,
          email: dto.email ?? null,
          avatar: fixMediaUrl(dto.avatar) ?? null,
          language: dto.language ?? null,
          monogram: name.trim().charAt(0).toUpperCase() || 'A',
          role: dto.role ?? 'tourist',
          providerPaid: dto.providerPaid === true,
          supportExpiresAt: dto.supportExpiresAt ?? null,
          // The account's own list wins; an empty one leaves whatever was picked before sign-in.
          interests: dto.interests?.length ? dto.interests : state.user.interests,
          travel: {
            whatsapp: dto.whatsapp ?? null,
            gender: dto.gender ?? null,
            birthYear: dto.birthYear ?? null,
            address: dto.address ?? null,
            pincode: dto.pincode ?? null,
            likedFoods: dto.likedFoods ?? [],
            travellerType: dto.travellerType ?? null,
            diet: dto.diet ?? null,
          },
        },
        // The server's answer replaces whatever the device believed. That is the whole fix for
        // a pass that used to be a local flag: it can now go false again if it lapsed.
        hasPass: hasPassFor(dto),
        passLifetime: isLifetimePass(dto.supportExpiresAt),
        passUntil: formatPassExpiry(dto.supportExpiresAt) ?? state.passUntil,
      };
    }

    case 'sessionChecked':
      return { ...state, sessionChecked: true };

    case 'providerChecked':
      return state.providerChecked ? state : { ...state, providerChecked: true };

    case 'signOut':
      return {
        ...state,
        signedIn: false,
        sessionChecked: true,
        // Signed out there is no business to ask about, so nothing is waiting on that answer.
        providerChecked: true,
        user: { ...INITIAL.user, interests: state.user.interests, onboarded: state.user.onboarded },
        hasPass: false,
        passLifetime: false,
        passUntil: INITIAL.passUntil,
        provider: null,
        mode: 'tourist',
        savedIds: [],
        providerRequests: [],
        providerStats: INITIAL.providerStats,
        providerLive: false,
        // Both belong to the account that left; the next one must not see them while its own sync
        // is in flight (or if it fails). The demo keeps its seeded count.
        vouchers: [],
        referrals: SEED_STATE ? state.referrals : 0,
        // With a server the feed is the account's, so it leaves with them.
        notifications: SEED_STATE ? state.notifications : [],
        // Server-side bookings belong to the account that just left. Local-only rows (the seeded
        // ticket, anything made before signing in) are the device's own and stay.
        bookings: state.bookings.filter((b) => b.id.startsWith('b-') || b.id.startsWith('seed-')),
      };

    case 'setReferrals':
      return { ...state, referrals: action.payload };

    case 'setVouchers':
      return { ...state, vouchers: action.payload };

    case 'setMode':
      return { ...state, mode: action.payload };

    case 'setProvider':
      return { ...state, provider: action.payload };

    case 'activatePlan':
      return state.provider
        ? { ...state, provider: { ...state.provider, planActive: true } }
        : state;

    case 'addBooking':
      return { ...state, bookings: [action.payload, ...state.bookings] };

    case 'setBookingStatus':
      return {
        ...state,
        bookings: state.bookings.map((b) =>
          b.id === action.payload.id
            ? {
                ...b,
                status: action.payload.status,
                code:
                  action.payload.status === 'confirmed'
                    ? (action.payload.code ?? b.code ?? bookingRef(b.id))
                    : b.code,
                confirmedAt: action.payload.status === 'confirmed' ? Date.now() : b.confirmedAt,
              }
            : b
        ),
      };

    case 'setCancelRequested':
      return {
        ...state,
        bookings: state.bookings.map((b) => (b.id === action.payload.id ? { ...b, cancelRequested: true } : b)),
      };

    case 'cancelBooking':
      return {
        ...state,
        bookings: state.bookings.map((b) =>
          b.id === action.payload.id
            ? { ...b, status: 'cancelled' as const, cancelledAt: Date.now() }
            : b
        ),
      };

    case 'notify':
      return { ...state, notifications: [action.payload, ...state.notifications] };

    case 'markAllRead':
      return {
        ...state,
        notifications: state.notifications.map((n) => ({ ...n, unread: false })),
      };

    case 'markRead':
      return {
        ...state,
        notifications: state.notifications.map((n) =>
          n.id === action.payload ? { ...n, unread: false } : n
        ),
      };

    case 'clearNotification':
      return { ...state, notifications: state.notifications.filter((n) => n.id !== action.payload) };

    case 'setNotifications':
      return { ...state, notifications: action.payload };

    case 'setSaved':
      return { ...state, savedIds: action.payload };

    case 'providerInbox':
      return {
        ...state,
        providerRequests: action.payload.items,
        providerStats: action.payload.stats,
        providerLive: true,
      };

    case 'toggleSaved':
      return {
        ...state,
        savedIds: action.payload.on
          ? [...new Set([...state.savedIds, action.payload.id])]
          : state.savedIds.filter((id) => id !== action.payload.id),
      };

    // Saving the same plan id again replaces it, so editing a saved itinerary updates it in place.
    case 'savePlan':
      return {
        ...state,
        plans: [action.payload, ...(state.plans ?? []).filter((p) => p.id !== action.payload.id)],
      };

    case 'deletePlan':
      return { ...state, plans: (state.plans ?? []).filter((p) => p.id !== action.payload) };

    default:
      return state;
  }
}

/* ── Context ─────────────────────────────────────────────────────────────── */

/** Everything a screen supplies to create a booking of any kind. */
export type BookingInput = {
  type: BookingType;
  subjectId: string;
  title: string;
  subtitle: string;
  providerName: string;
  providerFirstName: string;
  amount: number;
  room?: string;
  guests?: number;
  dates?: string;
  message?: string;
  checkIn?: string;
  checkOut?: string;
  nights?: number;
  /** Carried onto the booking so the confirmation screen can offer call and WhatsApp. */
  providerPhone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  /** The backend listing type, needed by POST /api/bookings. */
  listingType?: string;
  /** A driver booking's route, from the driver's own routes. */
  routeName?: string;
  /** A guide booking: which of the guide's services. */
  services?: string[];
  /** A homestay booking: the host's room, by name (its price sets the total). */
  roomName?: string;
  /** A driver booking: where from, where to, the pickup time, and days on a day-rate route. */
  pickupPlace?: string;
  dropPlace?: string;
  pickupTime?: string;
  days?: number;
  /** Whether this rate confirms instantly or waits on the host. */
  instant?: boolean;
  /** Applied voucher id for checkout. */
  voucherId?: string;
};

type StoreValue = {
  state: State;
  /** True when bookings are going to the backend rather than staying local. */
  usingApi: boolean;
  /** Tourist sends a booking request; returns the created booking. */
  requestBooking: (input: BookingInput) => Booking;
  /**
   * Instant-confirm booking — the OTA path. Skips the host entirely and comes
   * back already confirmed, with a code.
   */
  bookInstant: (input: BookingInput) => Booking;
  /**
   * Creates the request on the backend, as the website does. With the pass it goes to the host at
   * once; without it the server saves it unsent and this throws BookingFeeRequired, and the fee
   * sheet sends it (then call finishSent). A team-run listing (no host to accept) is confirmed.
   */
  bookViaApi: (input: BookingInput) => Promise<Booking>;
  /** The fee sheet sent the request (POST /bookings/:id/send): record it, or confirm one no host has to accept. */
  finishSent: (input: BookingInput, sent: BookingDTO) => Promise<Booking>;
  /** Replaces local bookings with the signed-in user's from the backend. */
  /** Re-reads the traveller's bookings, or takes a list just fetched (My Trips), so it is not asked twice. */
  syncBookings: (fetched?: BookingDTO[]) => Promise<void>;
  /**
   * The host accepts a request. Resolves once the server has it; rejects if it refused, so the
   * screen can say why rather than showing an acceptance that never happened.
   */
  confirmBooking: (id: string) => Promise<void>;
  /** Declines a request. Resolves only after the server has released it. */
  declineBooking: (id: string) => Promise<void>;
  /**
   * The traveller cancels with a reason, by the website's rule (lib/myTrips guestCancelMode): a
   * confirmed booking sends the host a cancel request ('requested'); an accepted one or a request
   * the host has not answered is cancelled at once ('cancelled'). Rejects if the server refused.
   */
  cancelBooking: (id: string, reason: string, note: string) => Promise<'cancelled' | 'requested'>;
  /**
   * Buys the ₹1 lifetime pass against the backend, then adopts the server's answer. Rejects if
   * the payment could not be taken, so the caller can show why rather than claiming success.
   * With no backend configured it flips the local demo flag, as it always did.
   */
  buyPass: () => Promise<void>;
  /** Re-reads the signed-in user from the server — pass status, role, name. */
  refreshUser: () => Promise<void>;
  /** Saves or unsaves a listing; resolves to the new state. Rejects (and reverts) on refusal. */
  toggleSaved: (listingId: string) => Promise<boolean>;
  /** Pulls the caller's provider profile from the server into `state.provider`. */
  syncProvider: () => Promise<void>;
  /** Pulls bookings made against this provider's listings. */
  syncProviderInbox: () => Promise<void>;
  /**
   * Registers as a provider. `mode: 'free'` starts on the free start (no payment until the first
   * bookings); otherwise it settles the ₹499 first year.
   */
  registerProvider: (input: {
    role: ProviderRoleId;
    businessName: string;
    location: string;
    upi: string;
    description: string;
    contactPhone: string;
    priceFrom?: number;
    /** The map pin chosen at setup; the server stores it on the provider and its first listing. */
    latitude?: number;
    longitude?: number;
    /** A driver's vehicle and the number on its plate. */
    vehicle?: string;
    vehicleNumber?: string;
    /** The sign-up wizard's photos (the first is the cover), sent as the onboarding body's `images`. */
    images?: string[];
    /** The sign-up wizard's listing extras (rooms, menu, goods, offers, photos...), as the website sends them. */
    extras?: Record<string, unknown>;
    mode?: 'free' | 'pay';
    /** The optional GST step on Pay now (lib/gstin.ts): null when not GST-registered. */
    gst?: GstPayload;
  }) => Promise<void>;
  /** Settles the ₹499 first-year payment for an existing provider profile (also ends the free start). */
  completeProviderRegistration: (gst?: GstPayload) => Promise<void>;
  /** Puts an existing unpaid sign-up on the free start. */
  startFreeRegistration: () => Promise<void>;
  /** Pays the yearly renewal for the signed-in host's plan year, then re-reads the provider row. */
  renewProvider: (gst?: GstPayload) => Promise<void>;
  /** Pulls the saved-listing ids from the server. */
  syncFavorites: () => Promise<void>;
  /** Pulls how many accounts the user's invite code has brought in. */
  syncReferrals: () => Promise<void>;
  /** Pulls the user's available vouchers. */
  syncVouchers: () => Promise<void>;
  /** Adopts a referral count the caller already fetched (the Refer screen reads it itself). */
  setReferrals: (joined: number) => void;
  /** Permanently deletes the account server-side, then signs out. */
  deleteAccount: () => Promise<void>;
  /** Adopts a freshly signed-in user and pulls their bookings. */
  startSession: (user: UserDTO) => Promise<void>;
  /** Ends the session, clears the stored token and drops server-owned state. */
  signOut: () => Promise<void>;
  /** Saves (or replaces) a trip-planner itinerary on this device. */
  savePlan: (plan: TripPlan) => void;
  deletePlan: (id: string) => void;
  setMode: (mode: Mode) => void;
  setProvider: (p: ProviderProfile | null) => void;
  activatePlan: () => void;
  setUser: (u: Partial<User>) => void;
  setInterests: (ids: string[]) => void;
  markAllRead: () => void;
  markRead: (id: string) => void;
  /** Hides one notification for good (website Notifications ✕). */
  clearNotification: (id: string) => void;
  /** Hides them all; rejects (and puts them back) if the server refused. */
  clearAllNotifications: () => Promise<void>;
  /** Pulls the account's activity feed from the server. */
  syncNotifications: () => Promise<void>;
  /** Edits the host's business profile on the server, then re-reads it. */
  updateProviderProfile: (patch: {
    businessName?: string;
    location?: string;
    contactPhone?: string;
    upi?: string;
    /** A pin the host moved. Clears a Google Maps verification on the server. */
    latitude?: number;
    longitude?: number;
  }) => Promise<void>;
  /** Verifies the host's pin from a pasted Google Maps link, then re-reads the profile. */
  verifyLocation: (mapsUrl: string) => Promise<{ latitude: number; longitude: number }>;
  /** Requests waiting on the provider, newest first. */
  pendingRequests: Booking[];
  unreadCount: number;
};

const StoreContext = createContext<StoreValue | null>(null);

/**
 * The same store for components that need only a slice of it (useStoreSelect) or only its actions
 * (useStoreActions). `useStore()` re-renders on every change anywhere in the state; the header,
 * the tab bar and every card's heart sit on every screen, so they read through this instead and
 * render again only when what they show changes. The value never changes identity.
 */
type StoreLive = {
  getState: () => State;
  subscribe: (listener: () => void) => () => void;
  latest: { current: StoreValue | null };
};
const StoreLiveContext = createContext<StoreLive | null>(null);

const STORAGE_KEY = '1d.state.v1';
/** The least time between two foreground re-syncs. */
const FOREGROUND_SYNC_MS = 60_000;

/**
 * The bundled demo confirms a pending request by itself after this long, so one person can walk
 * the whole flow with no server and no second device.
 *
 * It must never run against a backend. It used to: rides and nature walks called
 * `requestBooking` unconditionally, so twenty seconds after tapping Book a traveller was shown
 * "Dawa confirmed your booking! Code 1DJ-4821 · contact unlocked" — plus an OS notification —
 * for a request that had never left the phone. `requestBooking` now refuses to arm the timer
 * when an API is configured.
 */
const AUTO_CONFIRM_MS = 20_000;

/**
 * After the Razorpay sheet succeeded but `/payments/verify` was lost, the webhook settles the
 * order on its own. Polls `settled` until it holds, and otherwise says so in words that tell the
 * payer not to pay again — a raw network error here invites exactly that second payment.
 */
async function waitForSettlement(settled: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    await new Promise((r) => setTimeout(r, 2000));
    try {
      if (await settled()) return;
    } catch {
      // Still offline; keep waiting.
    }
  }
  throw new Error(
    'Your payment went through but we could not confirm it yet. Do not pay again — ' +
      'reopen the app in a minute and it will show as active.'
  );
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  // Every request carries the side (Business or Traveller), so the server can hold the same line
  // the screens do. Set during render so the first request after a switch already carries it.
  setRequestSide(state.mode === 'provider' && state.signedIn ? 'business' : 'traveller');
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  // Lets the stable callbacks below read current bookings without taking a
  // dependency on `state` and re-creating themselves on every change.
  const stateRef = useRef(state);
  stateRef.current = state;

  // Hydrate once.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (cancelled) return;
        if (!raw) {
          dispatch({ type: 'hydrate', payload: {} });
          return;
        }
        try {
          const saved = JSON.parse(raw) as Partial<State>;
          dispatch({ type: 'hydrate', payload: saved });
        } catch {
          dispatch({ type: 'hydrate', payload: {} });
        }
      })
      .catch(() => dispatch({ type: 'hydrate', payload: {} }));
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist on change (skip the pre-hydration render), at most every half second: a burst of syncs
  // used to serialise and write the whole state once per update. The latest state is written when
  // the app goes to the background, so a quick close loses nothing.
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const writeState = useCallback(() => {
    persistTimer.current = null;
    const now = stateRef.current;
    if (!now.hydrated) return;
    const { hydrated, providerChecked, ...persisted } = now;
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(persisted)).catch(() => {});
  }, []);
  useEffect(() => {
    if (!state.hydrated || persistTimer.current) return;
    persistTimer.current = setTimeout(writeState, 500);
  }, [state, writeState]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active' || !persistTimer.current) return;
      clearTimeout(persistTimer.current);
      writeState();
    });
    return () => {
      sub.remove();
      if (persistTimer.current) clearTimeout(persistTimer.current);
    };
  }, [writeState]);

  // Clear timers on unmount.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      Object.values(pending).forEach(clearTimeout);
    };
  }, []);


  const notify = useCallback((n: Omit<AppNotification, 'id' | 'at' | 'unread'>) => {
    // With a server the feed is the server's (see syncNotifications). A local copy of the same
    // event would show up twice, so only the no-server demo writes its own.
    if (isApiEnabled()) return;
    dispatch({
      type: 'notify',
      payload: { ...n, id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: Date.now(), unread: true },
    });
  }, []);

  /**
   * The host accepting a request.
   *
   * Against a backend this is PATCH /bookings/:id/confirm, which moves the row to `accepted` —
   * the host has agreed and the dates are now held unconditionally, but the guest still has to
   * pay before it is `confirmed`. Locally (the seed-content demo) it confirms outright, which is
   * what the prototype always did and what makes a one-person demo possible.
   */
  const confirmBooking = useCallback<StoreValue['confirmBooking']>(
    async (id) => {
      const timer = timers.current[id];
      if (timer) {
        clearTimeout(timer);
        delete timers.current[id];
      }

      if (isApiEnabled() && stateRef.current.signedIn && !id.startsWith('b-')) {
        const dto = await apiEndpoints.acceptBooking(id);
        dispatch({
          type: 'setBookingStatus',
          payload: { id, status: mapStatus(dto.status) },
        });
        return;
      }

      // Local demo row only — anything with a server id took the branch above.
      dispatch({
        type: 'setBookingStatus',
        payload: { id, status: 'confirmed', code: localBookingCode() },
      });
    },
    []
  );

  // Notify when a booking flips to confirmed, wherever that came from.
  const seenConfirmed = useRef<Set<string>>(new Set());
  useEffect(() => {
    state.bookings.forEach((b) => {
      if (b.status === 'confirmed' && !seenConfirmed.current.has(b.id)) {
        seenConfirmed.current.add(b.id);
        // Skip notifications for bookings restored from storage.
        if (b.confirmedAt && Date.now() - b.confirmedAt < 5_000) {
          notify({
            icon: '✅',
            iconTone: 'green',
            title: `${b.providerFirstName} confirmed your ${b.type === 'stay' ? 'stay' : b.type === 'ride' ? 'ride' : 'booking'}!`,
            body: `Code ${b.code} · contact unlocked`,
            accent: true,
          });
          // Confirmation arrives in the app and, when permitted, as an
          // on-device alert. It does not depend on WhatsApp or SMS delivery.
          void notifyBookingConfirmed(b.id);
        }
      }
    });
  }, [state.bookings, notify]);

  const newId = () => `b-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const requestBooking = useCallback<StoreValue['requestBooking']>(
    (input) => {
      const booking: Booking = {
        ...input,
        id: newId(),
        status: 'pending',
        createdAt: Date.now(),
      };
      dispatch({ type: 'addBooking', payload: booking });
      notify({
        icon: '📨',
        iconTone: 'orange',
        title: `Request sent to ${booking.providerFirstName}`,
        body: booking.subtitle,
      });
      // Demo only. With a server, a host confirms from their own phone and nothing here may
      // pretend they did.
      if (!isApiEnabled()) {
        timers.current[booking.id] = setTimeout(() => {
          delete timers.current[booking.id];
          void confirmBooking(booking.id);
        }, AUTO_CONFIRM_MS);
      }
      return booking;
    },
    [notify, confirmBooking]
  );

  const bookInstant = useCallback<StoreValue['bookInstant']>(
    (input) => {
      const booking: Booking = {
        ...input,
        id: newId(),
        status: 'confirmed',
        code: localBookingCode(),
        createdAt: Date.now(),
        confirmedAt: Date.now(),
      };
      dispatch({ type: 'addBooking', payload: booking });
      // The confirmation notification is raised by the effect that watches for
      // bookings flipping to `confirmed`, so it fires exactly once either way.
      return booking;
    },
    []
  );


  const declineBooking = useCallback<StoreValue['declineBooking']>(
    async (id) => {
      const timer = timers.current[id];
      if (timer) {
        clearTimeout(timer);
        delete timers.current[id];
      }
      // Declining is a cancellation server-side — the route accepts the listing's owner as well
      // as the guest. There is no separate decline endpoint, and none is needed.
      if (isApiEnabled() && stateRef.current.signedIn && !id.startsWith('b-')) {
        // Do not tell the host a request is gone until the server has released it.
        await apiEndpoints.cancelBooking(id);
      }
      dispatch({ type: 'setBookingStatus', payload: { id, status: 'declined' } });
      notify({
        icon: '😔',
        iconTone: 'orange',
        title: 'Request declined',
        body: 'Those dates just filled up — try another stay or new dates.',
      });
    },
    [notify]
  );

  /**
   * Pulls the signed-in user's bookings. The backend cannot store a fare
   * breakdown, so anything we already hold locally for a booking (fare,
   * cancellation window, room) is merged over the server row rather than lost.
   */
  const syncBookings = useCallback<StoreValue['syncBookings']>(async (fetched) => {
    if (!isApiEnabled()) return;
    const items = fetched ?? (await apiEndpoints.myBookings());
    const localById = new Map(stateRef.current.bookings.map((b) => [b.id, b]));

    const merged: Booking[] = items.map((dto: BookingDTO) => {
      const local = localById.get(dto.id);
      const status = mapStatus(dto.status);
      return {
        ...local,
        id: dto.id,
        // Both of these used to be guessed as a stay, because only a booking made on this
        // device in this session carried its type. The server has always sent `listing_type`,
        // so a ride restored after a reinstall no longer comes back calling its driver a host.
        type: bookingTypeOf(dto.listing_type, local?.type),
        listingType: dto.listing_type ?? local?.listingType,
        // The server is the record of whether this still waits on the host.
        awaitingHost: dto.awaiting_host ?? local?.awaitingHost,
        subjectId: dto.listing_id,
        title: dto.listing_title,
        // A booking made on this phone keeps its own line ("12–14 Apr · 2 nights · 2 guests").
        // One saved by an older version as raw dates ("2026-11-20 – 2026-11-22") is rewritten
        // the website's way ("20 - 22 Nov 2026").
        subtitle:
          local?.subtitle && !/^\d{4}-\d{2}-\d{2}/.test(local.subtitle)
            ? local.subtitle
            : formatTripDates(dto.check_in, dto.check_out) || `${dto.guests} guests`,
        providerName: local?.providerName ?? 'Host',
        providerFirstName: local?.providerFirstName ?? 'the host',
        // The provider's own price for the stay, for reference. It is not money that moved
        // through the platform — the ₹1 fee is the only thing that did.
        // The server's own figure first (room price, quoted fare and days included); the local guess
        // only for a booking it does not total (other rides, guides).
        amount:
          (typeof dto.amount === 'number' ? dto.amount : null) ??
          local?.amount ??
          bookingAmount(
            dto.listing_type,
            dto.listing?.price ?? 0,
            dto.guests,
            dto.check_in && dto.check_out ? nightsBetween(dto.check_in, dto.check_out) : (local?.nights ?? 1)
          ),
        status,
        code: status === 'confirmed' ? bookingRef(dto.id) : local?.code,
        createdAt: Date.parse(dto.created_at) || local?.createdAt || Date.now(),
        confirmedAt: dto.confirmed_at ? Date.parse(dto.confirmed_at) : local?.confirmedAt,
        guests: dto.guests,
        checkIn: dto.check_in ?? local?.checkIn,
        checkOut: dto.check_out ?? local?.checkOut,
        message: dto.notes ?? local?.message,
        voucherId: dto.voucher_id || local?.voucherId,
        appliedDiscount: dto.applied_discount || local?.appliedDiscount,
        routeName: dto.route_name ?? undefined,
        services: dto.services ?? [],
        completed: dto.completed ?? false,
        reviewed: dto.reviewed ?? false,
        cancelRequested: !!(dto as { cancel_request?: unknown }).cancel_request,
        room: dto.room_name ?? local?.room,
        pickupPlace: dto.pickup_place ?? local?.pickupPlace ?? null,
        dropPlace: dto.drop_place ?? local?.dropPlace ?? null,
        pickupTime: dto.pickup_time ?? local?.pickupTime ?? null,
        days: dto.days ?? local?.days ?? null,
        declined: dto.declined === true,
        cancelledBy: dto.cancelled_by ?? null,
        cancelReason: dto.cancel_reason ?? null,
        cancelNote: dto.cancel_note ?? null,
      };
    });

    // Local-only rows (the seeded ticket, anything made before signing in) are
    // kept so signing in never looks like losing a trip.
    const serverIds = new Set(merged.map((b) => b.id));
    const localOnly = stateRef.current.bookings.filter((b) => !serverIds.has(b.id));
    // Its own action: `hydrate` resets providerChecked, which sent the host dashboard back to its
    // spinner on every foreground.
    dispatch({ type: 'setBookings', payload: [...merged, ...localOnly] });
  }, []);

  /**
   * The backend path for an instant booking. Two calls, and no payment: bookings are free.
   *   POST /bookings              → pending_payment
   *   POST /bookings/:id/checkout → confirmed, under the server's listing lock
   *
   * The fare breakdown stays on the device: the backend stores a single price
   * per listing, so it has nowhere to put one.
   */
  /**
   * Re-reads the guest's vouchers. The server burns one when a booking is made and gives it back
   * when that booking is cancelled before it is confirmed, so the list on the device is wrong the
   * moment either happens; a stale one is offered again and the next booking is refused for it.
   */
  const reloadVouchers = useCallback(() => {
    if (!isApiEnabled() || !stateRef.current.signedIn) return;
    apiEndpoints
      .getVouchers()
      .then((items) => dispatch({ type: 'setVouchers', payload: items }))
      .catch(() => {});
  }, []);

  /**
   * Confirms a sent request that no host has to accept (a team-run listing), as the website's
   * checkout after send. If checkout is refused (the dates went to someone else first, or the
   * listing is not taking bookings) it throws, and the booking is not reported as confirmed.
   */
  const confirmSent = useCallback(
    async (input: BookingInput, dto: BookingDTO): Promise<Booking> => {
      let confirmed: BookingDTO;
      try {
        confirmed = await apiEndpoints.checkoutBooking(dto.id);
      } catch (err) {
        const outcome = checkoutFailure(err);
        if (outcome === 'unknown') {
          // Timeout or no connection: the server may well have confirmed it. Cancelling now
          // could undo a real booking, so reconcile instead and tell the guest where to look.
          void syncBookings().catch(() => {});
          throw new Error(
            'We could not confirm whether this booking went through. Check My Trips before trying again.'
          );
        }
        // The server wants the host's yes first: keep it as a request, never cancel it.
        if (outcome === 'request') return recordRequest(input, dto);
        // No pass: the fee sheet offers the ₹1 fee or the pass (website useBookingFlow 402
        // fee_required). The booking stays as it is.
        if (outcome === 'fee') throw new apiEndpoints.BookingFeeRequired(dto.id, (err as Error).message);
        // Any other refusal is shown as it is, as the website does: the booking is never cancelled
        // from here (a 409 has already released it server-side).
        reloadVouchers();
        throw err;
      }
      const status = mapStatus(confirmed.status);
      const booking: Booking = {
        ...input,
        id: dto.id,
        status,
        code: status === 'confirmed' ? bookingRef(dto.id) : undefined,
        createdAt: Date.parse(dto.created_at) || Date.now(),
        confirmedAt: status === 'confirmed' ? Date.now() : undefined,
        // What the server actually applied, so the confirmation shows the discounted figure.
        appliedDiscount: dto.applied_discount || undefined,
      };
      dispatch({ type: 'addBooking', payload: booking });
      return booking;
    },
    // recordRequest is a plain function of dispatch, declared below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [syncBookings, reloadVouchers]
  );

  /** A sent request waiting for the host: stored as pending, shown on Request sent and in My Trips. */
  function recordRequest(input: BookingInput, dto: BookingDTO): Booking {
    const request: Booking = {
      ...input,
      id: dto.id,
      status: 'pending',
      awaitingHost: true,
      amount: Number((dto as BookingRequestDTO).amount) > 0 ? Number((dto as BookingRequestDTO).amount) : input.amount,
      createdAt: Date.parse(dto.created_at) || Date.now(),
      appliedDiscount: dto.applied_discount || undefined,
    };
    dispatch({ type: 'addBooking', payload: request });
    return request;
  }

  /** The voucher is spent once the request is out, whatever happens next. */
  const spendVoucher = (input: BookingInput) => {
    if (!input.voucherId) return;
    const spent = input.voucherId;
    dispatch({ type: 'setVouchers', payload: stateRef.current.vouchers.filter((v) => v.id !== spent) });
  };

  const bookViaApi = useCallback<StoreValue['bookViaApi']>(
    async (input) => {
      const res = await createBookingRequest({
        listing_id: input.subjectId,
        listing_type: input.listingType ?? 'homestay',
        check_in: input.checkIn,
        check_out: input.checkOut,
        guests: input.guests,
        notes: input.message,
        voucher_id: input.voucherId,
        route_name: input.routeName,
        services: input.services?.length ? input.services : undefined,
        room: input.roomName,
        pickup_place: input.pickupPlace,
        drop_place: input.dropPlace,
        pickup_time: input.pickupTime,
        days: input.days,
      });
      const dto = res.booking;
      const step = stepAfterCreate(res);
      // Without the pass the request is saved, not sent: the fee sheet offers ₹1 or the pass and
      // sends it. Nothing is recorded yet (My Trips never lists an unsent request), and the voucher
      // stays offered: sending again replaces this draft and gives its voucher back.
      if (step === 'fee') throw new apiEndpoints.BookingFeeRequired(dto.id, '');
      spendVoucher(input);
      // Board: a driver, homestay or guide run by a real host waits for the host's yes; accepting
      // it confirms it (no guest step since 2026-11-30).
      if (step === 'request') return recordRequest(input, dto);
      return confirmSent(input, dto);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [confirmSent]
  );

  const finishSent = useCallback<StoreValue['finishSent']>(
    async (input, sent) => {
      spendVoucher(input);
      if (stepAfterSend(sent) === 'request') return recordRequest(input, sent);
      return confirmSent(input, sent);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [confirmSent]
  );

  /** Pulls the saved-listing ids for the signed-in guest. Cheap enough to run on every resume. */
  /**
   * The invite count lives on the server (`GET /api/users/me/referrals`). It used to be a local
   * number that stayed at 0 against a backend, so the profile read "0 joined" whatever happened.
   */
  const syncReferrals = useCallback<StoreValue['syncReferrals']>(async () => {
    if (!isApiEnabled() || !stateRef.current.signedIn) return;
    const res = await apiEndpoints.getReferrals();
    dispatch({ type: 'setReferrals', payload: res.joined });
  }, []);

  const syncVouchers = useCallback<StoreValue['syncVouchers']>(async () => {
    if (!isApiEnabled() || !stateRef.current.signedIn) return;
    const items = await apiEndpoints.getVouchers();
    dispatch({ type: 'setVouchers', payload: items });
  }, []);

  /** Server `kind` → how the feed draws it. Unknown kinds still render, as a bell. */
  const syncNotifications = useCallback<StoreValue['syncNotifications']>(async () => {
    if (!isApiEnabled() || !stateRef.current.signedIn) return;
    const items = await apiEndpoints.listNotifications();
    const look: Record<string, { icon: string; iconTone: 'green' | 'orange'; accent?: boolean }> = {
      booking_request: { icon: '📨', iconTone: 'orange' },
      booking_accepted: { icon: '✅', iconTone: 'green', accent: true },
      booking_confirmed: { icon: '✅', iconTone: 'green', accent: true },
      booking_cancelled: { icon: '😔', iconTone: 'orange' },
      booking_expired: { icon: '⏳', iconTone: 'orange' },
      announcement: { icon: '📣', iconTone: 'green', accent: true },
    };
    dispatch({
      type: 'setNotifications',
      payload: items.map((n) => ({
        id: n.id,
        refId: n.ref_id,
        kind: n.kind,
        link: n.link ?? null,
        title: n.title,
        body: n.body,
        at: Date.parse(n.created_at) || Date.now(),
        unread: n.unread,
        ...(look[n.kind] ?? { icon: '🔔', iconTone: 'green' as const }),
      })),
    });
  }, []);

  const markAllRead = useCallback<StoreValue['markAllRead']>(() => {
    dispatch({ type: 'markAllRead' });
    if (isApiEnabled() && stateRef.current.signedIn) {
      // The next sync is the source of truth if this fails.
      void apiEndpoints.markAllNotificationsRead().catch(() => {});
    }
  }, []);

  const clearNotification = useCallback<StoreValue['clearNotification']>((id) => {
    dispatch({ type: 'clearNotification', payload: id });
    if (isApiEnabled() && stateRef.current.signedIn) {
      void apiEndpoints.clearNotification(id).catch(() => {});
    }
  }, []);

  const clearAllNotifications = useCallback<StoreValue['clearAllNotifications']>(async () => {
    const before = stateRef.current.notifications;
    dispatch({ type: 'setNotifications', payload: [] });
    if (!isApiEnabled() || !stateRef.current.signedIn) return;
    try {
      await apiEndpoints.clearAllNotifications();
    } catch (err) {
      dispatch({ type: 'setNotifications', payload: before });
      throw err;
    }
  }, []);

  const markRead = useCallback<StoreValue['markRead']>((id) => {
    dispatch({ type: 'markRead', payload: id });
    if (isApiEnabled() && stateRef.current.signedIn) {
      void apiEndpoints.markNotificationRead(id).catch(() => {});
    }
  }, []);

  /** Saves the vibe picks to the account too, so they follow the user to a new phone. */
  const setInterests = useCallback<StoreValue['setInterests']>((ids) => {
    dispatch({ type: 'setInterests', payload: ids });
    if (isApiEnabled() && stateRef.current.signedIn) {
      void apiEndpoints.updateProfile({ interests: ids }).catch(() => {});
    }
  }, []);

  // Stable identity: the Refer screen lists it as an effect dependency.
  const setReferrals = useCallback<StoreValue['setReferrals']>((joined) => {
    dispatch({ type: 'setReferrals', payload: joined });
  }, []);

  const syncFavorites = useCallback(async () => {
    if (!isApiEnabled() || !stateRef.current.signedIn) return;
    const ids = await apiEndpoints.favoriteIds();
    dispatch({ type: 'setSaved', payload: ids });
  }, []);

  /**
   * Saves or unsaves a listing.
   *
   * Optimistic, because a heart that waits on a round trip feels broken — but the local change
   * is rolled back if the server refuses, so the icon never claims something that did not
   * happen. Saving is behind the support fee server-side, so a 402 reaches the caller intact
   * and the screen sends the guest to the pass.
   */
  const toggleSaved = useCallback<StoreValue['toggleSaved']>(async (listingId) => {
    // On the business side saving asks to switch to Traveller first; nothing is saved, and the
    // caller's heart flips back as for any failed save.
    if (stateRef.current.mode === 'provider' && askToSwitch('save')) throw new SwitchAsked();
    const on = !stateRef.current.savedIds.includes(listingId);
    // Saving belongs to an account. A heart tapped while signed out used to fill and live only on
    // the phone until the next sign-in replaced it; refuse it so the caller can ask them to sign in.
    if (isApiEnabled() && !stateRef.current.signedIn) {
      throw new ApiError(401, 'Sign in to save places.');
    }
    dispatch({ type: 'toggleSaved', payload: { id: listingId, on } });

    if (!isApiEnabled()) return on;
    try {
      if (on) await apiEndpoints.addFavorite(listingId);
      else await apiEndpoints.removeFavorite(listingId);
    } catch (err) {
      dispatch({ type: 'toggleSaved', payload: { id: listingId, on: !on } });
      throw err;
    }
    return on;
  }, []);

  /**
   * Pulls every booking made against this provider's listings.
   *
   * The guest's name and phone come attached, which is the point: a host confirming a stay needs
   * to reach the person arriving. Amounts come from the listing's flat price times nights, since
   * the itemised fare only ever existed on the guest's device.
   */
  const syncProviderInbox = useCallback<StoreValue['syncProviderInbox']>(async () => {
    if (!isApiEnabled() || !stateRef.current.signedIn) return;
    const res = await apiEndpoints.providerBookings();

    const items: Booking[] = (res.items ?? []).map((dto) => {
      const nights =
        dto.check_in && dto.check_out
          ? Math.max(
              1,
              Math.round(
                (Date.parse(dto.check_out) - Date.parse(dto.check_in)) / 86_400_000
              )
            )
          : 1;
      const price = typeof dto.listing?.price === 'number' ? dto.listing.price : 0;
      const guest = dto.customer?.name ?? 'Guest';
      return {
        id: dto.id,
        // A driver's inbox holds rides. Typing them all as stays mislabelled them and would send
        // a host who opens one into the stay-only paths.
        type: bookingTypeOf(dto.listing_type),
        listingType: dto.listing_type,
        subjectId: dto.listing_id,
        title: dto.listing_title,
        subtitle: formatTripDates(dto.check_in, dto.check_out) || `${dto.guests} guests`,
        // From the provider's side the counterparty is the guest, so that is who these name.
        providerName: guest,
        providerFirstName: guest.split(' ')[0],
        // The server's figure when it sends one (the same rule as its revenue total).
        amount: typeof dto.amount === 'number' ? dto.amount : bookingAmount(dto.listing_type, price, dto.guests, nights),
        status: mapStatus(dto.status),
        awaitingHost: dto.awaiting_host,
        createdAt: Date.parse(dto.created_at) || Date.now(),
        confirmedAt: dto.confirmed_at ? Date.parse(dto.confirmed_at) : undefined,
        guests: dto.guests,
        checkIn: dto.check_in ?? undefined,
        checkOut: dto.check_out ?? undefined,
        nights,
        message: dto.notes ?? undefined,
        dates: formatTripDates(dto.check_in, dto.check_out) || undefined,
        guestName: guest,
        guestPhone: dto.customer?.phone,
        voucherId: dto.voucher_id || undefined,
        appliedDiscount: dto.applied_discount || undefined,
        routeName: dto.route_name ?? undefined,
        services: dto.services ?? [],
        completed: dto.completed ?? false,
        room: dto.room_name ?? undefined,
        listingServices: Array.isArray(dto.listing?.extras?.services)
          ? (dto.listing!.extras!.services as { name?: unknown; price?: unknown; unit?: unknown }[])
              .filter((sv) => sv && typeof sv.name === 'string')
              .map((sv) => ({ name: String(sv.name), price: Number(sv.price) || 0, unit: typeof sv.unit === 'string' ? sv.unit : undefined }))
          : [],
        listingLocation: dto.listing?.location || undefined,
        host: {
          acceptedAt: dto.accepted_at ?? null,
          pickupTime: dto.pickup_time ?? null,
          pickupPlace: dto.pickup_place ?? null,
          dropPlace: dto.drop_place ?? null,
          days: dto.days ?? null,
          cancelReason: dto.cancel_reason ?? null,
          cancelNote: dto.cancel_note ?? null,
          cancelledBy: dto.cancelled_by ?? null,
          cancelLate: !!dto.cancel_late,
          declined: !!dto.declined,
          cancelRequest: dto.cancel_request
            ? { reason: dto.cancel_request.reason, note: dto.cancel_request.note, late: !!dto.cancel_request.late }
            : null,
          cancelRequestKept: !!dto.cancel_request_kept,
          noShowOpen: !!dto.no_show_open,
        },
      };
    });

    dispatch({
      type: 'providerInbox',
      payload: { items, stats: res.stats ?? INITIAL.providerStats },
    });
  }, []);

  /** Adopts the server's provider row, or clears the local one when there is none. */
  const syncProvider = useCallback<StoreValue['syncProvider']>(async () => {
    if (!isApiEnabled() || !stateRef.current.signedIn) {
      dispatch({ type: 'providerChecked' });
      return;
    }
    let dto: Awaited<ReturnType<typeof apiEndpoints.myProvider>>;
    try {
      dto = await apiEndpoints.myProvider();
    } finally {
      // Asked, answered or failed: either way the dashboard should stop waiting and decide.
      dispatch({ type: 'providerChecked' });
    }
    if (!dto) {
      dispatch({ type: 'setProvider', payload: null });
      return;
    }
    dispatch({
      type: 'setProvider',
      payload: {
        id: dto.id,
        role: dto.business_type as ProviderRoleId,
        businessName: dto.business_name,
        location: dto.location,
        // The UPI id is stored in the provider row's extras; keep the device copy only for older rows.
        contactPhone: dto.contact_phone,
        latitude: dto.latitude,
        longitude: dto.longitude,
        locationVerified: Boolean(dto.extras?.location_verification),
        upi: typeof dto.extras?.upi === 'string' ? dto.extras.upi : (stateRef.current.provider?.upi ?? ''),
        planActive: dto.status === 'active',
        planExpiresAt: dto.plan_expires_at ?? null,
        planLive: dto.plan_active ?? dto.status === 'active',
        status: dto.status,
        kycStatus: dto.kyc_status,
        approvalPending: dto.approval_pending === true,
        coOwner: dto.access === 'co_owner',
        grace: dto.grace ?? null,
        gstin: dto.gstin ?? null,
        gstLegalName: dto.gst_legal_name ?? null,
        hostName: typeof dto.extras?.host_name === 'string' ? dto.extras.host_name : null,
        hostAvatar: typeof dto.extras?.host_avatar === 'string' ? dto.extras.host_avatar : null,
      },
    });
  }, []);

  /**
   * Registers a provider against the backend and settles the ₹499 first year.
   *
   * Two calls, because a provider row lands as `pending_payment` and only the settled payment
   * flips it to `active` — which is also what exempts them from the pass. Submitting
   * again while still unpaid updates the draft rather than failing, so an interrupted signup
   * resumes rather than stranding someone.
   */
  const registerProvider = useCallback<StoreValue['registerProvider']>(
    async (input) => {
      if (!isApiEnabled()) {
        // Demo path: the profile stays on the device, exactly as the prototype did.
        dispatch({
          type: 'setProvider',
          payload: { ...input, planActive: true },
        });
        return;
      }
      if (!stateRef.current.signedIn) throw new Error('Sign in before registering as a provider.');

      const onboardInput = {
        business_name: input.businessName,
        business_type: input.role as 'homestay' | 'driver' | 'guide' | 'shop' | 'cafe',
        description: input.description,
        location: input.location,
        contact_phone: input.contactPhone,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        price_from: input.priceFrom ?? 0,
        ...(input.images?.length ? { images: input.images } : {}),
        extras: {
          ...(input.extras ?? {}),
          ...(input.upi ? { upi: input.upi } : {}),
          ...(input.vehicle ? { vehicle: input.vehicle } : {}),
          ...(input.vehicleNumber ? { vehicle_number: input.vehicleNumber } : {}),
          // A driver's pickup areas, picked on setup (src/provider/onboardingAreas.ts).
          ...(input.role === 'driver' && getOnboardingAreas().length ? { areas: getOnboardingAreas() } : {}),
        },
      };
      // A homestay's, cafe's or shop's place check from setup (src/provider/onboardingLocation.ts):
      // the Google Maps link and/or the phone's reading. A failed check does not block sign-up; the
      // server's `location_check_error` is kept there for the plan screen to show.
      const locationCheck =
        input.role === 'homestay' || input.role === 'cafe' || input.role === 'shop' ? getOnboardingLocationCheck() : null;
      const dto = locationCheck
        ? await onboardWithLocationCheck(onboardInput, locationCheck)
        : await apiEndpoints.onboardProvider(onboardInput);

      if (dto.status !== 'active' && input.mode === 'free') {
        await apiEndpoints.startFree();
      } else if (dto.status !== 'active') {
        try {
          await apiEndpoints.payProviderRegistration(dto.id, {
            name: input.businessName,
            contact: input.contactPhone,
          }, input.gst);
        } catch (err) {
          // The sheet succeeded but /verify was lost. The webhook settles the order on its own,
          // so wait for the host to turn active instead of reporting a failure that would invite
          // a second payment.
          if (!(err instanceof apiEndpoints.PaymentUnconfirmed)) throw err;
          await waitForSettlement(
            async () => (await apiEndpoints.myProvider())?.status === 'active'
          );
        }
      }
      // Read both back: the provider row for its new status, and the user row because paying
      // the registration also sets providerPaid, which is what exempts the support fee.
      const [, session] = await Promise.all([syncProvider(), apiEndpoints.me()]);
      dispatch({ type: 'session', payload: { user: session.user } });
    },
    [syncProvider]
  );

  /** Lets a host finish the ₹499 registration from a blocked listing screen. */
  const completeProviderRegistration = useCallback<StoreValue['completeProviderRegistration']>(async (gst) => {
    if (!isApiEnabled()) {
      const provider = stateRef.current.provider;
      if (provider) dispatch({ type: 'setProvider', payload: { ...provider, planActive: true } });
      return;
    }
    if (!stateRef.current.signedIn) throw new Error('Sign in before completing your registration.');
    const provider = stateRef.current.provider;
    if (!provider?.id) throw new Error('Start your host registration before paying.');

    try {
      await apiEndpoints.payProviderRegistration(provider.id, {
        name: provider.businessName,
        contact: stateRef.current.user.phone,
      }, gst);
    } catch (err) {
      if (!(err instanceof apiEndpoints.PaymentUnconfirmed)) throw err;
      // A host on the free start is already active; the payment shows as their year starting.
      await waitForSettlement(async () => {
        const p = await apiEndpoints.myProvider();
        return p?.status === 'active' && !!p.plan_expires_at;
      });
    }

    const [, session] = await Promise.all([syncProvider(), apiEndpoints.me()]);
    dispatch({ type: 'session', payload: { user: session.user } });
  }, [syncProvider]);

  /** Puts an existing unpaid sign-up on the free start, then re-reads it. */
  const startFreeRegistration = useCallback<StoreValue['startFreeRegistration']>(async () => {
    if (!isApiEnabled()) {
      const provider = stateRef.current.provider;
      if (provider) dispatch({ type: 'setProvider', payload: { ...provider, planActive: true } });
      return;
    }
    if (!stateRef.current.signedIn) throw new Error('Sign in before starting.');
    await apiEndpoints.startFree();
    await syncProvider();
  }, [syncProvider]);

  /**
   * Renews the host's plan year. The amount lives on the server; renewing early adds the year on
   * top of the current expiry, so there is no reason to hide the button until it lapses.
   */
  const renewProvider = useCallback<StoreValue['renewProvider']>(async (gst) => {
    if (!isApiEnabled() || !stateRef.current.signedIn) {
      throw new Error('Sign in before renewing your plan.');
    }
    const provider = stateRef.current.provider;
    if (!provider?.id) throw new Error('No host profile to renew.');
    const before = provider.planExpiresAt ?? null;
    try {
      await apiEndpoints.renewProviderPlan(provider.id, {
        name: provider.businessName,
        contact: stateRef.current.user.phone,
      }, gst);
    } catch (err) {
      if (!(err instanceof apiEndpoints.PaymentUnconfirmed)) throw err;
      // A renewal stacks a year onto the expiry, so a second payment is a real second payment.
      // Settled means the expiry moved.
      await waitForSettlement(async () => {
        const next = (await apiEndpoints.myProvider())?.plan_expires_at ?? null;
        return next !== null && next !== before;
      });
    }
    await syncProvider();
  }, [syncProvider]);

  /** Edits the host's business details on the server and adopts the result. */
  const updateProviderProfile = useCallback<StoreValue['updateProviderProfile']>(
    async (patch) => {
      if (!isApiEnabled() || !stateRef.current.signedIn) {
        throw new Error('Sign in before editing your business.');
      }
      await apiEndpoints.updateProvider({
        business_name: patch.businessName,
        location: patch.location,
        contact_phone: patch.contactPhone,
        upi: patch.upi,
        latitude: patch.latitude,
        longitude: patch.longitude,
      });
      await syncProvider();
    },
    [syncProvider]
  );

  const verifyLocation = useCallback<StoreValue['verifyLocation']>(
    async (mapsUrl) => {
      if (!isApiEnabled() || !stateRef.current.signedIn) {
        throw new Error('Sign in before verifying your location.');
      }
      const pin = await apiEndpoints.verifyLocation(mapsUrl);
      await syncProvider();
      return { latitude: pin.latitude, longitude: pin.longitude };
    },
    [syncProvider]
  );

  /**
   * Restores a session from the token in secure storage.
   *
   * Runs once on boot. A token that the server no longer accepts is cleared rather than left to
   * fail the next write with a confusing 401 — which is what happened before, because nothing
   * ever called /auth/me.
   */
  const restoreSession = useCallback(async () => {
    if (!isApiEnabled()) {
      dispatch({ type: 'sessionChecked' });
      return;
    }
    const token = await getToken();
    if (!token) {
      // No token means no session, whatever the persisted state says. `signedIn` and `hasPass`
      // are written to AsyncStorage and restored verbatim, and only `sessionChecked` used to run
      // here — so the app came up believing it was signed in, showed "Pass active" with the buy
      // button disabled, and 401'd on every write. The two stores genuinely diverge: Android's
      // auto-backup restores AsyncStorage onto a new device while Keystore values, being
      // device-bound, cannot come back.
      dispatch({ type: stateRef.current.signedIn ? 'signOut' : 'sessionChecked' });
      dispatch({ type: 'providerChecked' });
      return;
    }
    try {
      const { user } = await apiEndpoints.me();
      dispatch({ type: 'session', payload: { user } });
      // The syncs below read stateRef, which only catches up with the dispatch above on the next
      // render (same as startSession). When the saved state said signed out (new phone, cleared
      // data) they all skipped, so a host's business was never loaded on launch (audit 2026-11-08).
      stateRef.current = { ...stateRef.current, signedIn: true };
      // Bookings and vouchers included: restored from AsyncStorage they can be a launch behind,
      // which showed an old figure on My trips and offered a voucher that had already been spent.
      await Promise.all([
        syncBookings().catch(() => {}),
        syncVouchers().catch(() => {}),
        syncFavorites().catch(() => {}),
        syncProvider().catch(() => {}),
        syncReferrals().catch(() => {}),
        syncNotifications().catch(() => {}),
      ]);
    } catch (err) {
      if (err instanceof ApiError && err.isAuth) {
        await apiEndpoints.signOut();
        dispatch({ type: 'signOut' });
      } else {
        // A flaky network is not a signed-out user — keep the token and try again next launch.
        dispatch({ type: 'sessionChecked' });
        // Nothing more to wait for this launch; screens fall back to what is stored.
        dispatch({ type: 'providerChecked' });
      }
    }
  }, [syncBookings, syncVouchers, syncFavorites, syncProvider, syncReferrals, syncNotifications]);

  const refreshUser = useCallback<StoreValue['refreshUser']>(async () => {
    if (!isApiEnabled()) return;
    const { user } = await apiEndpoints.me();
    dispatch({ type: 'session', payload: { user } });
  }, []);

  const startSession = useCallback<StoreValue['startSession']>(
    async (user) => {
      dispatch({ type: 'session', payload: { user } });
      // The syncs below read stateRef, which only catches up with the dispatch above on the next
      // render. Without this they all saw `signedIn: false` and skipped, so a host who had just
      // signed in was not recognised as a host (no business, no Business switch), and saved
      // places, vouchers, referrals and notifications stayed empty until the next launch.
      stateRef.current = { ...stateRef.current, signedIn: true };
      await Promise.all([
        syncBookings().catch(() => {
          /* a first sync that fails is not a failed sign-in */
        }),
        syncFavorites().catch(() => {}),
        syncProvider().catch(() => {}),
        syncReferrals().catch(() => {}),
        syncVouchers().catch(() => {}),
        syncNotifications().catch(() => {}),
      ]);
    },
    [syncBookings, syncFavorites, syncProvider, syncReferrals, syncVouchers, syncNotifications]
  );

  const signOut = useCallback<StoreValue['signOut']>(async () => {
    // Stop this phone receiving the account's alerts. Best effort, and before the token goes.
    const pushToken = lastPushToken();
    if (pushToken && isApiEnabled()) {
      await apiEndpoints.unregisterPushToken(pushToken).catch(() => {});
    }
    await apiEndpoints.signOut();
    dispatch({ type: 'signOut' });
  }, []);

  /**
   * Irreversible, and the stores require it to exist. The server deletes the account's listings,
   * bookings and payments; the local session is torn down the same way a sign-out would.
   */
  const deleteAccount = useCallback<StoreValue['deleteAccount']>(async () => {
    if (isApiEnabled() && stateRef.current.signedIn) {
      await apiEndpoints.deleteAccount();
    }
    await apiEndpoints.signOut();
    dispatch({ type: 'signOut' });
    // A sign-out keeps the saved itineraries because they are the phone's own; deleting the
    // account is a request to be forgotten, so they go too.
    stateRef.current.plans?.forEach((p) => dispatch({ type: 'deletePlan', payload: p.id }));
  }, []);

  /**
   * The real ₹1 purchase. Three things have to be true before the server will take it: there is
   * a backend, someone is signed in, and the reference is that same person's user id.
   */
  const buyPass = useCallback<StoreValue['buyPass']>(async () => {
    if (!isApiEnabled()) {
      dispatch({ type: 'buyPass' });
      return;
    }
    const user = stateRef.current.user;
    if (!user.id) {
      throw new Error('Sign in before buying the pass.');
    }
    // Prefilled so the payer is not retyping the number they just signed in with.
    try {
      await apiEndpoints.buySupportPass(user.id, { name: user.name, contact: user.phone });
    } catch (err) {
      if (!(err instanceof apiEndpoints.PaymentUnconfirmed)) throw err;
      await waitForSettlement(async () => hasPassFor((await apiEndpoints.me()).user));
    }
    // Read the pass back rather than assuming — the expiry is computed server-side, and it is
    // what every later 402 will be decided on.
    await refreshUser();
  }, [refreshUser]);

  const cancelBooking = useCallback<StoreValue['cancelBooking']>(
    async (id, reason, note) => {
      const timer = timers.current[id];
      if (timer) {
        clearTimeout(timer);
        delete timers.current[id];
      }
      const booking = stateRef.current.bookings.find((b) => b.id === id);

      // Awaited, and the error is allowed to reach the caller. This used to be fire-and-forget
      // behind a message quoting a refund figure to two decimal places — for money the platform
      // never held. Bookings are free and the room is settled with the host, so a cancellation
      // here is a message to the host, not a reversal of a payment we took.
      const live = isApiEnabled() && booking && !id.startsWith('b-');
      // A confirmed booking is never cancelled outright: the host is asked, and accepts or keeps it.
      if (booking && guestCancelMode(booking.status) === 'guest_request') {
        if (live) await apiEndpoints.askToCancel(id, reason, note);
        dispatch({ type: 'setCancelRequested', payload: { id } });
        return 'requested';
      }
      if (live) {
        await apiEndpoints.guestCancelBooking(id, reason, note);
        // A voucher spent on a booking that was never confirmed comes back.
        if (booking?.voucherId) reloadVouchers();
      }

      dispatch({ type: 'cancelBooking', payload: { id } });
      notify({
        icon: '🚫',
        iconTone: 'orange',
        title: 'Booking cancelled',
        body: 'The host has been told. Anything you agreed to pay them directly is between you.',
      });
      return 'cancelled';
    },
    [notify, reloadVouchers]
  );

  /**
   * The server rejected the stored session — sign out, once, wherever it happened.
   *
   * Guarded on `signedIn` because a 401 from a call made while already signed out is not news,
   * and dispatching for it would clear local state a second time.
   */
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (!stateRef.current.signedIn) return;
      dispatch({ type: 'signOut' });
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // Check the stored token once, after hydration so a restored session isn't overwritten by it.
  const sessionRestored = useRef(false);
  useEffect(() => {
    if (!state.hydrated || sessionRestored.current) return;
    sessionRestored.current = true;
    void restoreSession();
  }, [state.hydrated, restoreSession]);

  /**
   * Re-sync whenever the app comes back to the foreground.
   *
   * Bookings used to be fetched exactly once, at login, so a stay booked on the website — or
   * cancelled by the host — never showed up. Foreground is the right trigger: it costs one
   * request at the moment the guest is about to look at the screen.
   */
  // Hand the server this phone's push token once signed in. Delivery still needs the backend push
  // worker, but registration must happen first so the server knows which device to reach.
  useEffect(() => {
    if (!state.signedIn || !isApiEnabled() || Platform.OS === 'web') return;
    // The first sign-in is the only intentional permission prompt. Once allowed, the token is
    // saved server-side immediately; a guest does not have to wait for their first confirmation
    // before this phone becomes reachable for a remote booking update.
    // Not when the person turned notifications off on the Notifications screen (push.ts).
    void registerPushIfWanted({ requestPermission: true }).catch(() => {});
  }, [state.signedIn]);

  // When the foreground re-sync last ran: switching apps back and forth (or Android pausing the app
  // for a permission dialog or the photo picker) re-read seven endpoints every time.
  const lastForegroundSync = useRef(0);
  useEffect(() => {
    if (!state.signedIn) return;
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      if (Date.now() - lastForegroundSync.current < FOREGROUND_SYNC_MS) return;
      lastForegroundSync.current = Date.now();
      void syncBookings().catch(() => {});
      void refreshUser().catch(() => {});
      // The host's plan can change while the app sits in the background (renewed, lapsed, the
      // free start paused), so the business side re-reads it too.
      // Not while the host is still filling in setup (a provider with no server row yet): the server
      // answers "none" and that wiped the draft, so the setup screen redirected to /provider/join.
      // Android pauses the app for every permission dialog and the photo picker, so tapping
      // "Use my location" on the place step was enough to throw the host back a page.
      const draftOnly = !!stateRef.current.provider && !stateRef.current.provider.id;
      if (!draftOnly) void syncProvider().catch(() => {});
      void syncFavorites().catch(() => {});
      void syncReferrals().catch(() => {});
      void syncVouchers().catch(() => {});
      void syncNotifications().catch(() => {});
      // A token can appear after the person enables notifications in system settings. Do not ask
      // again here; this only re-registers a permission that already exists.
      void registerPushIfWanted().catch(() => {});
    });
    return () => sub.remove();
  }, [state.signedIn, syncBookings, refreshUser, syncProvider, syncFavorites, syncReferrals, syncVouchers, syncNotifications]);

  const value = useMemo<StoreValue>(() => {
    // A provider only sees requests for the kind of business they run, so a
    // jeep request never turns up in a homestay owner's inbox.
    const roleAcceptsType: Record<string, Booking['type'][]> = {
      homestay: ['stay'],
      driver: ['ride'],
      guide: ['walk'],
      cafe: [],
      shop: [],
    };
    const accepted = roleAcceptsType[state.provider?.role ?? 'homestay'] ?? [];
    const pendingFromUser = state.bookings.filter(
      (b) => b.status === 'pending' && accepted.includes(b.type)
    );
    // Demo fixtures only. This was gated on `providerLive`, which is false until the server has
    // answered — so a host whose inbox request simply failed was shown three invented booking
    // requests, with guest names and dates, and could accept one.
    const seeded: Booking[] =
      !isApiEnabled() && state.provider?.role === 'homestay'
        ? SEED_HOST_REQUESTS.map((r) => ({
            id: r.id,
            type: 'stay' as const,
            subjectId: 'norbu',
            title: `${r.guest} · ${r.room}`,
            subtitle: `${r.dates} · ${r.guests} guests`,
            providerName: 'You',
            providerFirstName: 'You',
            amount: r.amount,
            status: 'pending' as const,
            createdAt: Date.now() - 3_600_000,
            room: r.room,
            guests: r.guests,
            dates: r.dates,
          }))
        : [];

    return {
      state,
      usingApi: isApiEnabled(),
      requestBooking,
      bookInstant,
      bookViaApi,
      finishSent,
      syncBookings,
      confirmBooking,
      declineBooking,
      cancelBooking,
      buyPass,
      refreshUser,
      startSession,
      signOut,
      toggleSaved,
      syncFavorites,
      syncReferrals,
      syncVouchers,
      setReferrals,
      deleteAccount,
      syncProvider,
      syncProviderInbox,
      registerProvider,
      startFreeRegistration,
      completeProviderRegistration,
      renewProvider,
      savePlan: (plan) => dispatch({ type: 'savePlan', payload: plan }),
      deletePlan: (id) => dispatch({ type: 'deletePlan', payload: id }),
      setMode: (mode) => dispatch({ type: 'setMode', payload: mode }),
      setProvider: (p) => dispatch({ type: 'setProvider', payload: p }),
      activatePlan: () => dispatch({ type: 'activatePlan' }),
      setUser: (u) => dispatch({ type: 'setUser', payload: u }),
      setInterests,
      markAllRead,
      markRead,
      clearNotification,
      clearAllNotifications,
      syncNotifications,
      updateProviderProfile,
      verifyLocation,
      pendingRequests: (isApiEnabled()
        ? state.providerRequests.filter((b) => b.status === 'pending' && b.awaitingHost !== false)
        : [...pendingFromUser, ...seeded]
      ).sort((a, b) => b.createdAt - a.createdAt),
      unreadCount: state.notifications.filter((n) => n.unread).length,
    };
  }, [
    state,
    requestBooking,
    bookInstant,
    bookViaApi,
    finishSent,
    syncBookings,
    confirmBooking,
    declineBooking,
    cancelBooking,
    buyPass,
    refreshUser,
    startSession,
    signOut,
    toggleSaved,
    syncFavorites,
    syncReferrals,
    syncVouchers,
    setReferrals,
    deleteAccount,
    syncProvider,
    syncProviderInbox,
    registerProvider,
    startFreeRegistration,
    completeProviderRegistration,
    renewProvider,
    markRead,
    clearNotification,
    clearAllNotifications,
    markAllRead,
    setInterests,
    syncNotifications,
    updateProviderProfile,
    verifyLocation,
  ]);

  // Selectors hear about a new state once it is committed.
  const latest = useRef<StoreValue | null>(null);
  latest.current = value;
  const listeners = useRef(new Set<() => void>());
  useEffect(() => {
    listeners.current.forEach((listener) => listener());
  }, [state]);
  const live = useMemo<StoreLive>(
    () => ({
      getState: () => stateRef.current,
      subscribe: (listener) => {
        listeners.current.add(listener);
        return () => listeners.current.delete(listener);
      },
      latest,
    }),
    []
  );

  return (
    <StoreLiveContext.Provider value={live}>
      <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
    </StoreLiveContext.Provider>
  );
}

function useStoreLive(): StoreLive {
  const live = useContext(StoreLiveContext);
  if (!live) throw new Error('useStoreSelect must be used inside <StoreProvider>');
  return live;
}

/**
 * One slice of the state; the component renders again only when the slice changes. Return a
 * primitive or a part of the state as it is (`s.user`, `s.savedIds.includes(id)`), never a new
 * object or array built in the selector, which would differ on every read.
 */
export function useStoreSelect<T>(select: (state: State) => T): T {
  const live = useStoreLive();
  return useSyncExternalStore(live.subscribe, () => select(live.getState()));
}

type Actions = { [K in keyof StoreValue as StoreValue[K] extends (...args: never[]) => unknown ? K : never]: StoreValue[K] };

/** The store's actions, without re-rendering when the state changes. Each call goes to the latest one. */
export function useStoreActions(): Actions {
  const live = useStoreLive();
  return useMemo(
    () =>
      new Proxy({} as Actions, {
        get: (_target, key) => (...args: unknown[]) =>
          ((live.latest.current as unknown as Record<string | symbol, (...a: unknown[]) => unknown>)[key])(...args),
      }),
    [live]
  );
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}

export function useBooking(id?: string): Booking | undefined {
  return useStoreSelect((s) => s.bookings.find((b) => b.id === id));
}
