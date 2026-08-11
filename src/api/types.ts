/**
 * Wire types for the 1 Darjeeling backend (Studio-1947/1darjeelingvv1).
 *
 * These mirror what the Express routes actually return, snake_case and all —
 * they are deliberately not the app's own types. `src/api/adapt.ts` is the only
 * place the two shapes meet, so a backend field rename lands in one file.
 */

/** `type` discriminator on a listing row. */
export type ListingType = 'homestay' | 'driver' | 'shop' | 'cafe' | 'event' | 'spot';

/** GET /api/listings → { items: ListingDTO[] } */
export type ListingDTO = {
  id: string;
  title: string;
  type: ListingType | string;
  description: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  /** Single flat price in rupees. The backend has no per-room rate model. */
  price: number;
  image: string;
  tags: string[];
  provider_id: string;
  /** Free-form JSON. Seed data uses `amenities: string[]`, `month`, `no_reserve`. */
  extras: Record<string, unknown>;
  created_at: string;
  rating: number;
  review_count: number;
  provider_verified: boolean;
};

/** Backend booking lifecycle. Confirmation is driven by the payments flow. */
export type BookingStatusDTO = 'pending_payment' | 'confirmed' | 'cancelled' | string;

/** POST /api/bookings → { booking: BookingDTO } */
export type BookingDTO = {
  id: string;
  user_id: string;
  listing_id: string;
  listing_type: string;
  listing_title: string;
  check_in: string | null;
  check_out: string | null;
  guests: number;
  notes: string | null;
  status: BookingStatusDTO;
  created_at: string;
  confirmed_at?: string | null;
  /** Only present on GET /api/bookings/me. */
  listing?: ListingDTO | null;
};

export type UserDTO = {
  id: string;
  phone: string;
  name: string;
  role: string;
  email: string | null;
  language: string | null;
  avatar: string | null;
  provider_paid?: boolean;
};

/** POST /api/auth/otp/send */
export type OtpSendResponse = {
  sent: boolean;
  channel: string;
  exists: boolean;
  /** Only returned when the server runs with MOCK_OTP enabled. */
  mock_otp?: string;
  hint?: string;
};

/** POST /api/auth/otp/verify */
export type OtpVerifyResponse = {
  token: string;
  user: UserDTO;
};

/** PATCH /api/bookings/:id/cancel */
export type CancelResponse = {
  booking: BookingDTO;
  /** Whether a settled payment was actually returned. No amount is given. */
  refunded: boolean;
};

/** Every error route returns `{ detail }`. */
export type ErrorDTO = { detail: string };
