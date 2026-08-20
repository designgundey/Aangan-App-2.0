import { api, setToken } from './client';
import type {
  BookingDTO,
  BusinessType,
  CancelResponse,
  ListingDTO,
  OtpSendResponse,
  OtpVerifyResponse,
  ProviderDTO,
  ProviderInboxDTO,
  ReviewDTO,
  ReviewSummaryDTO,
  RouteEstimateDTO,
  UserDTO,
  WeatherDTO,
} from './types';

/* ── Auth ────────────────────────────────────────────────────────────────── */

export function sendOtp(phone: string, channel: 'whatsapp' | 'sms' = 'whatsapp') {
  return api.post<OtpSendResponse>('/api/auth/otp/send', { phone, channel });
}

/**
 * Verify a code and start a session. `name` is only consulted by the backend
 * when the phone number is new, so passing it always makes first login and
 * returning login the same call.
 */
export async function verifyOtp(input: { phone: string; otp: string; name?: string }) {
  const res = await api.post<OtpVerifyResponse>('/api/auth/otp/verify', input);
  await setToken(res.token);
  return res;
}

export function me() {
  return api.get<{ user: UserDTO }>('/api/auth/me', { auth: true });
}

export async function signOut() {
  await setToken(null);
}

/* ── Account ─────────────────────────────────────────────────────────────── */

/** Only `name`, `email`, `language` and `avatar` are writable — the server ignores the rest. */
export async function updateProfile(patch: {
  name?: string;
  email?: string;
  language?: string;
  avatar?: string;
}): Promise<UserDTO> {
  const res = await api.patch<{ user: UserDTO }>('/api/users/me', patch, { auth: true });
  return res.user;
}

/**
 * Irreversible. The server also deletes the account's listings, bookings and payments, so the
 * caller should confirm first and sign out straight after.
 */
export function deleteAccount() {
  return api.delete<{ deleted: boolean }>('/api/users/me', { auth: true });
}

/* ── Listings ────────────────────────────────────────────────────────────── */

export async function listListings(params: {
  type?: string;
  q?: string;
  limit?: number;
  signal?: AbortSignal;
}): Promise<ListingDTO[]> {
  const qs = new URLSearchParams();
  if (params.type) qs.set('type', params.type);
  if (params.q) qs.set('q', params.q);
  if (params.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs}` : '';
  const res = await api.get<{ items: ListingDTO[] }>(`/api/listings${suffix}`, {
    signal: params.signal,
  });
  return res.items ?? [];
}

export async function getListing(id: string, signal?: AbortSignal): Promise<ListingDTO> {
  const res = await api.get<{ item: ListingDTO }>(`/api/listings/${id}`, { signal });
  return res.item;
}

/* ── Bookings ────────────────────────────────────────────────────────────── */

export async function createBooking(input: {
  listing_id: string;
  listing_type: string;
  check_in?: string;
  check_out?: string;
  guests?: number;
  notes?: string;
}): Promise<BookingDTO> {
  const res = await api.post<{ booking: BookingDTO }>('/api/bookings', input, { auth: true });
  return res.booking;
}

export async function myBookings(signal?: AbortSignal): Promise<BookingDTO[]> {
  const res = await api.get<{ items: BookingDTO[] }>('/api/bookings/me', { auth: true, signal });
  return res.items ?? [];
}

export function cancelBooking(id: string) {
  return api.patch<CancelResponse>(`/api/bookings/${id}/cancel`, undefined, { auth: true });
}

/* ── Payments ────────────────────────────────────────────────────────────── */

/**
 * The backend's fixed-price flows. Amounts live server-side in `config.AMOUNTS`
 * and are never sent by the client:
 *   booking_commission    ₹1   — settling it is what confirms a booking
 *   platform_support      ₹12  — the 1 Darjeeling tourist pass
 *   provider_registration ₹99  — the provider plan
 */
export type PaymentFlow =
  | 'booking_commission'
  | 'platform_support'
  | 'provider_registration'
  | 'donation';

export type OrderResponse = {
  mock: boolean;
  key_id: string;
  order: { id: string; amount: number; currency: string };
  amount: number;
};

export function createOrder(flow: PaymentFlow, referenceId: string) {
  return api.post<OrderResponse>(
    '/api/payments/order',
    { flow, reference_id: referenceId },
    { auth: true }
  );
}

/** Only available while the server runs with MOCK_PAYMENTS=true. */
export function completeMockPayment(input: {
  order_id: string;
  flow: PaymentFlow;
  reference_id: string;
}) {
  return api.post<{ ok: boolean; status: string }>('/api/payments/mock/complete', input, {
    auth: true,
  });
}

/**
 * Take a fixed-price flow all the way to settled.
 *
 * Against a mock-payments server this completes end to end. Against a real one
 * the order comes back with a live gateway id that needs the Razorpay checkout
 * sheet, which this app does not embed — so we stop and say so rather than
 * pretending the payment went through.
 */
export async function payFixedFlow(flow: PaymentFlow, referenceId: string): Promise<void> {
  const order = await createOrder(flow, referenceId);
  if (!order.mock) {
    throw new Error(
      'This server takes real payments — the Razorpay checkout is not wired into the app yet.'
    );
  }
  await completeMockPayment({ order_id: order.order.id, flow, reference_id: referenceId });
}

/**
 * Buys the ₹12 annual platform support fee — the "tourist pass".
 *
 * Until this settles the server refuses bookings, favourites and reviews with a 402 carrying
 * `support_required`, so this is not an upsell: it is the gate on the whole tourist funnel. The
 * reference for this flow is the payer's own user id, which is what the server checks against
 * the bearer token before it will create the order.
 */
export function buySupportPass(userId: string) {
  return payFixedFlow('platform_support', userId);
}

/* ── Providers ───────────────────────────────────────────────────────────── */

/**
 * Submits a provider profile.
 *
 * The row lands as `pending_payment`; it becomes `active` only once the ₹99 registration fee
 * settles against it. Submitting again while still unpaid updates the existing draft rather than
 * failing, so an interrupted signup can be resumed.
 */
export async function onboardProvider(input: {
  business_name: string;
  business_type: BusinessType;
  description: string;
  location: string;
  contact_phone: string;
  latitude?: number | null;
  longitude?: number | null;
  price_from?: number;
  images?: string[];
  extras?: Record<string, unknown>;
}): Promise<ProviderDTO> {
  const res = await api.post<{ provider: ProviderDTO }>('/api/providers/onboard', input, {
    auth: true,
  });
  return res.provider;
}

/** The caller's provider profile, or null if they have never onboarded. */
export async function myProvider(signal?: AbortSignal): Promise<ProviderDTO | null> {
  const res = await api.get<{ provider: ProviderDTO | null }>('/api/providers/me', {
    auth: true,
    signal,
  });
  return res.provider ?? null;
}

/** The ₹99 registration fee. Settling it is what flips a provider to `active`. */
export function payProviderRegistration(providerId: string) {
  return payFixedFlow('provider_registration', providerId);
}

/** Bookings against every listing this provider owns, with the guest's contact details. */
export function providerBookings(signal?: AbortSignal) {
  return api.get<ProviderInboxDTO>('/api/bookings/provider', { auth: true, signal });
}

/* ── Favorites ───────────────────────────────────────────────────────────── */

/** The listings themselves, for the Saved screen. */
export async function listFavorites(signal?: AbortSignal): Promise<ListingDTO[]> {
  const res = await api.get<{ items: ListingDTO[] }>('/api/favorites', { auth: true, signal });
  return res.items ?? [];
}

/** Just the ids — enough to render a filled or empty heart without fetching every listing. */
export async function favoriteIds(signal?: AbortSignal): Promise<string[]> {
  const res = await api.get<{ ids: string[] }>('/api/favorites/ids', { auth: true, signal });
  return res.ids ?? [];
}

export function addFavorite(listingId: string) {
  return api.post<{ ok: boolean }>('/api/favorites', { listing_id: listingId }, { auth: true });
}

export function removeFavorite(listingId: string) {
  return api.delete<{ ok: boolean }>(`/api/favorites/${listingId}`, { auth: true });
}

/* ── Reviews ─────────────────────────────────────────────────────────────── */

export function listingReviews(listingId: string, signal?: AbortSignal) {
  return api.get<{ summary: ReviewSummaryDTO; reviews: ReviewDTO[] }>(
    `/api/reviews/listing/${listingId}`,
    { signal }
  );
}

export async function postReview(input: {
  listing_id: string;
  rating: number;
  comment?: string;
}): Promise<ReviewDTO> {
  const res = await api.post<{ review: ReviewDTO }>('/api/reviews', input, { auth: true });
  return res.review;
}

export function deleteReview(id: string) {
  return api.delete<{ ok: boolean }>(`/api/reviews/${id}`, { auth: true });
}

/* ── Conditions ──────────────────────────────────────────────────────────── */

/** Weather for a named location — 'darjeeling', 'kalimpong', … Unknown names fall back. */
export function weather(location: string, signal?: AbortSignal) {
  return api.get<WeatherDTO>(`/api/weather?location=${encodeURIComponent(location)}`, { signal });
}

/** Shared-jeep and taxi fare bands between two named hubs. */
export function routeEstimate(from: string, to: string, signal?: AbortSignal) {
  const qs = new URLSearchParams({ from, to });
  return api.get<RouteEstimateDTO>(`/api/routes/estimate?${qs}`, { signal });
}

/* ── Health ──────────────────────────────────────────────────────────────── */

/** Used by the connection banner to tell "server down" from "no results". */
export function health(signal?: AbortSignal) {
  return api.get<Record<string, unknown>>('/api/health', { signal });
}
