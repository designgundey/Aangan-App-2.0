import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';

import { isApiEnabled } from '@/api/client';
import * as apiEndpoints from '@/api/endpoints';
import type { BookingDTO } from '@/api/types';
import { SEED_HOST_REQUESTS, type ProviderRoleId } from '@/data/content';
import { notifyBookingConfirmed } from '@/notifications/local';
import { refundFor, type Fare, type RefundQuote } from '@/data/search';

/* ── Types ───────────────────────────────────────────────────────────────── */

export type BookingStatus = 'pending' | 'confirmed' | 'declined' | 'ticket' | 'cancelled';
export type BookingType = 'stay' | 'ride' | 'walk';

export type Booking = {
  id: string;
  type: BookingType;
  /** Provider-facing entity id (stay id, driver id, trail id). */
  subjectId: string;
  title: string;
  subtitle: string;
  providerName: string;
  providerFirstName: string;
  amount: number;
  status: BookingStatus;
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
  roomCount?: number;
  rateId?: string;
  /** Fare snapshot taken at booking time — prices move, receipts don't. */
  fare?: Fare;
  /** Copied off the rate so the policy survives a catalogue change. */
  freeCancelHours?: number;
  cancelledAt?: number;
  refundAmount?: number;
};

export type AppNotification = {
  id: string;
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
  role: ProviderRoleId;
  businessName: string;
  location: string;
  upi: string;
  planActive: boolean;
};

export type User = {
  name: string;
  phone: string;
  city: string;
  monogram: string;
  interests: string[];
  onboarded: boolean;
};

export type State = {
  hydrated: boolean;
  user: User;
  hasPass: boolean;
  passUntil: string;
  mode: Mode;
  provider: ProviderProfile | null;
  bookings: Booking[];
  notifications: AppNotification[];
  referrals: number;
};

/* ── Initial state ───────────────────────────────────────────────────────── */

const INITIAL: State = {
  hydrated: false,
  user: {
    name: 'Aanya Sharma',
    phone: '+91 98832 41067',
    city: 'Kolkata',
    monogram: 'A',
    interests: [],
    onboarded: false,
  },
  hasPass: false,
  passUntil: '9 Nov 2027',
  mode: 'tourist',
  provider: null,
  bookings: [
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
  ],
  notifications: [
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
  ],
  referrals: 2,
};

/* ── Actions ─────────────────────────────────────────────────────────────── */

type Action =
  | { type: 'hydrate'; payload: Partial<State> }
  | { type: 'setUser'; payload: Partial<User> }
  | { type: 'setInterests'; payload: string[] }
  | { type: 'buyPass' }
  | { type: 'setMode'; payload: Mode }
  | { type: 'setProvider'; payload: ProviderProfile | null }
  | { type: 'activatePlan' }
  | { type: 'addBooking'; payload: Booking }
  | { type: 'setBookingStatus'; payload: { id: string; status: BookingStatus; code?: string } }
  | { type: 'cancelBooking'; payload: { id: string; refund: number } }
  | { type: 'notify'; payload: AppNotification }
  | { type: 'markAllRead' };

function bookingCode(): string {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `1DJ-${n}`;
}

/** Backend booking status → the app's. `pending_payment` is our `pending`. */
function mapStatus(status: string): BookingStatus {
  switch (status) {
    case 'confirmed':
      return 'confirmed';
    case 'cancelled':
      return 'cancelled';
    case 'pending_payment':
    default:
      return 'pending';
  }
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'hydrate':
      return { ...state, ...action.payload, hydrated: true };

    case 'setUser': {
      const user = { ...state.user, ...action.payload };
      const first = user.name.trim().charAt(0).toUpperCase();
      return { ...state, user: { ...user, monogram: first || 'A' } };
    }

    case 'setInterests':
      return { ...state, user: { ...state.user, interests: action.payload } };

    case 'buyPass':
      return { ...state, hasPass: true };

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
                    ? (action.payload.code ?? b.code ?? bookingCode())
                    : b.code,
                confirmedAt: action.payload.status === 'confirmed' ? Date.now() : b.confirmedAt,
              }
            : b
        ),
      };

    case 'cancelBooking':
      return {
        ...state,
        bookings: state.bookings.map((b) =>
          b.id === action.payload.id
            ? {
                ...b,
                status: 'cancelled' as const,
                cancelledAt: Date.now(),
                refundAmount: action.payload.refund,
              }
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
  roomCount?: number;
  rateId?: string;
  fare?: Fare;
  freeCancelHours?: number;
  /** The backend listing type, needed by POST /api/bookings. */
  listingType?: string;
  /** Whether this rate confirms instantly or waits on the host. */
  instant?: boolean;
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
  /** Creates the booking on the backend (and settles it when instant). */
  bookViaApi: (input: BookingInput) => Promise<Booking>;
  /** Replaces local bookings with the signed-in user's from the backend. */
  syncBookings: () => Promise<void>;
  /** Provider confirms — unlocks the code and notifies the tourist. */
  confirmBooking: (id: string) => void;
  declineBooking: (id: string) => void;
  /** Cancels and returns what the guest gets back under the rate's policy. */
  cancelBooking: (id: string) => RefundQuote;
  /** What a cancellation would refund right now, without performing it. */
  refundPreview: (booking: Booking) => RefundQuote;
  buyPass: () => void;
  setMode: (mode: Mode) => void;
  setProvider: (p: ProviderProfile | null) => void;
  activatePlan: () => void;
  setUser: (u: Partial<User>) => void;
  setInterests: (ids: string[]) => void;
  markAllRead: () => void;
  /** Requests waiting on the provider, newest first. */
  pendingRequests: Booking[];
  unreadCount: number;
};

const StoreContext = createContext<StoreValue | null>(null);

const STORAGE_KEY = '1d.state.v1';

/**
 * In the real product a host confirms from their own phone. So the prototype
 * stays demoable by one person, a pending request auto-confirms after this
 * delay — unless the user switches to provider mode and confirms it first.
 */
const AUTO_CONFIRM_MS = 20_000;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, INITIAL);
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

  // Persist on change (skip the pre-hydration render).
  useEffect(() => {
    if (!state.hydrated) return;
    const { hydrated, ...persisted } = state;
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(persisted)).catch(() => {});
  }, [state]);

  // Clear timers on unmount.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      Object.values(pending).forEach(clearTimeout);
    };
  }, []);

  const notify = useCallback((n: Omit<AppNotification, 'id' | 'at' | 'unread'>) => {
    dispatch({
      type: 'notify',
      payload: { ...n, id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: Date.now(), unread: true },
    });
  }, []);

  const confirmBooking = useCallback(
    (id: string) => {
      const timer = timers.current[id];
      if (timer) {
        clearTimeout(timer);
        delete timers.current[id];
      }
      const code = bookingCode();
      dispatch({ type: 'setBookingStatus', payload: { id, status: 'confirmed', code } });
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
            title: `${b.providerFirstName} confirmed your ${b.type === 'stay' ? 'stay' : 'booking'}!`,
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
      timers.current[booking.id] = setTimeout(() => {
        delete timers.current[booking.id];
        confirmBooking(booking.id);
      }, AUTO_CONFIRM_MS);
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
        code: bookingCode(),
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

  /**
   * The backend path for an instant booking. Three calls, because a booking is
   * only `confirmed` there once a payment against it settles:
   *   POST /bookings          → pending_payment
   *   POST /payments/order    → booking_commission order (₹1, fixed server-side)
   *   POST /payments/mock/... → settles, and the booking flips to confirmed
   *
   * The fare breakdown stays on the device: the backend stores a single price
   * per listing and a flat commission, so it has nowhere to put one.
   */
  const bookViaApi = useCallback<StoreValue['bookViaApi']>(
    async (input) => {
      const dto = await apiEndpoints.createBooking({
        listing_id: input.subjectId,
        listing_type: input.listingType ?? 'homestay',
        check_in: input.checkIn,
        check_out: input.checkOut,
        guests: input.guests,
        notes: input.message,
      });

      let status: BookingStatus = mapStatus(dto.status);
      if (input.instant) {
        // A booking that was created but could not be paid for is left pending
        // rather than being reported as confirmed.
        await apiEndpoints.payFixedFlow('booking_commission', dto.id);
        status = 'confirmed';
      }

      const booking: Booking = {
        ...input,
        id: dto.id,
        status,
        code: status === 'confirmed' ? bookingCode() : undefined,
        createdAt: Date.parse(dto.created_at) || Date.now(),
        confirmedAt: status === 'confirmed' ? Date.now() : undefined,
      };
      dispatch({ type: 'addBooking', payload: booking });
      return booking;
    },
    []
  );

  const declineBooking = useCallback(
    (id: string) => {
      const timer = timers.current[id];
      if (timer) {
        clearTimeout(timer);
        delete timers.current[id];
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
   * A booking made before rates carried a fare snapshot still has to be
   * cancellable, so fall back to treating the stored amount as the total.
   */
  const fareOf = (b: Booking) =>
    b.fare ?? {
      total: b.amount,
      taxes: 0,
      serviceFee: 0,
      pricePerNight: b.nights ? Math.round(b.amount / b.nights) : b.amount,
      rooms: b.roomCount ?? 1,
    };

  const refundPreview = useCallback<StoreValue['refundPreview']>((booking) => {
    return refundFor({
      fare: fareOf(booking),
      freeCancelHours: booking.freeCancelHours ?? 24,
      // Rides and walks have no ISO date; treat them as cancellable today.
      checkIn: booking.checkIn ?? new Date().toISOString().slice(0, 10),
    });
  }, []);

  /**
   * Pulls the signed-in user's bookings. The backend cannot store a fare
   * breakdown, so anything we already hold locally for a booking (fare,
   * cancellation window, room) is merged over the server row rather than lost.
   */
  const syncBookings = useCallback<StoreValue['syncBookings']>(async () => {
    if (!isApiEnabled()) return;
    const items = await apiEndpoints.myBookings();
    const localById = new Map(stateRef.current.bookings.map((b) => [b.id, b]));

    const merged: Booking[] = items.map((dto: BookingDTO) => {
      const local = localById.get(dto.id);
      const status = mapStatus(dto.status);
      return {
        ...local,
        id: dto.id,
        type: (local?.type ?? 'stay') as BookingType,
        subjectId: dto.listing_id,
        title: dto.listing_title,
        subtitle:
          local?.subtitle ??
          ([dto.check_in, dto.check_out].filter(Boolean).join(' – ') || `${dto.guests} guests`),
        providerName: local?.providerName ?? 'Host',
        providerFirstName: local?.providerFirstName ?? 'the host',
        amount: local?.amount ?? local?.fare?.total ?? 0,
        status,
        code: status === 'confirmed' ? (local?.code ?? bookingCode()) : local?.code,
        createdAt: Date.parse(dto.created_at) || local?.createdAt || Date.now(),
        confirmedAt: dto.confirmed_at ? Date.parse(dto.confirmed_at) : local?.confirmedAt,
        guests: dto.guests,
        checkIn: dto.check_in ?? local?.checkIn,
        checkOut: dto.check_out ?? local?.checkOut,
        message: dto.notes ?? local?.message,
      };
    });

    // Local-only rows (the seeded ticket, anything made before signing in) are
    // kept so signing in never looks like losing a trip.
    const serverIds = new Set(merged.map((b) => b.id));
    const localOnly = stateRef.current.bookings.filter((b) => !serverIds.has(b.id));
    dispatch({ type: 'hydrate', payload: { bookings: [...merged, ...localOnly] } });
  }, []);

  const cancelBooking = useCallback<StoreValue['cancelBooking']>(
    (id) => {
      const timer = timers.current[id];
      if (timer) {
        clearTimeout(timer);
        delete timers.current[id];
      }
      const booking = stateRef.current.bookings.find((b) => b.id === id);

      // Tell the server too, but never block the guest's screen on it — the
      // refund quote below is computed from the rate's own policy either way.
      if (isApiEnabled() && booking) {
        void apiEndpoints.cancelBooking(id).catch(() => {
          /* surfaced by the next syncBookings */
        });
      }
      const quote: RefundQuote = booking
        ? refundPreview(booking)
        : { refundable: false, refund: 0, penalty: 0, reason: 'Booking not found.' };

      dispatch({ type: 'cancelBooking', payload: { id, refund: quote.refund } });
      notify({
        icon: '🚫',
        iconTone: 'orange',
        title: 'Booking cancelled',
        body:
          quote.refund > 0
            ? `₹${quote.refund.toLocaleString('en-IN')} will be refunded in 5–7 working days.`
            : 'No refund is due under this rate’s policy.',
      });
      return quote;
    },
    [notify, refundPreview]
  );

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
    const seeded: Booking[] =
      state.provider?.role === 'homestay'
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
      syncBookings,
      confirmBooking,
      declineBooking,
      cancelBooking,
      refundPreview,
      buyPass: () => dispatch({ type: 'buyPass' }),
      setMode: (mode) => dispatch({ type: 'setMode', payload: mode }),
      setProvider: (p) => dispatch({ type: 'setProvider', payload: p }),
      activatePlan: () => dispatch({ type: 'activatePlan' }),
      setUser: (u) => dispatch({ type: 'setUser', payload: u }),
      setInterests: (ids) => dispatch({ type: 'setInterests', payload: ids }),
      markAllRead: () => dispatch({ type: 'markAllRead' }),
      pendingRequests: [...pendingFromUser, ...seeded].sort((a, b) => b.createdAt - a.createdAt),
      unreadCount: state.notifications.filter((n) => n.unread).length,
    };
  }, [
    state,
    requestBooking,
    bookInstant,
    bookViaApi,
    syncBookings,
    confirmBooking,
    declineBooking,
    cancelBooking,
    refundPreview,
  ]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}

export function useBooking(id?: string): Booking | undefined {
  const { state } = useStore();
  return state.bookings.find((b) => b.id === id);
}
