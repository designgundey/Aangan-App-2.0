import { Platform } from 'react-native';

import { api, API_BASE, ApiError, getRequestSide, getToken, setToken } from './client';
import { openCheckout, type CheckoutPrefill } from '@/payments/razorpay';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { sampleListing, sampleListings } from '@/data/sampleListings';
import type {
  BookingDTO,
  BusinessType,
  CancelResponse,
  ListingDTO,
  MyBookingDTO,
  OtpSendResponse,
  OtpVerifyResponse,
  KycDocDTO,
  NotificationDTO,
  ProviderDTO,
  ProviderInboxDTO,
  ProviderProfileDTO,
  ReviewDTO,
  ReviewSummaryDTO,
  RouteEstimateDTO,
  UserDTO,
  VoucherDTO,
  WeatherDTO,
} from './types';
import { flowBreakup, rupees, type PriceBreakup } from '@/lib/prices';
import type { GstPayload } from '@/lib/gstin';
import type { ReactionKind } from '@/lib/reactions';
import type { SiteLayout } from '@/lib/hostSite';
import { verifiedFirst } from '@/lib/verified';

export interface GoogleSignInResponse {
  token: string;
  user: UserDTO;
}

/* ── Auth ────────────────────────────────────────────────────────────────── */

/** Request the Aangan WhatsApp OTP. The delivery channel is intentionally fixed for mobile. */
export function sendWhatsAppOtp(phone: string) {
  return api.post<OtpSendResponse>('/api/auth/otp/send', { phone, channel: 'whatsapp' });
}

/**
 * Verify a code and start a session. `name` is only consulted by the backend
 * when the phone number is new, so passing it always makes first login and
 * returning login the same call.
 */
export async function verifyOtp(input: {
  phone: string;
  otp: string;
  name?: string;
  /** Only ever honoured on the request that creates the account — see backend lib/referrals.ts. */
  referral_code?: string;
  /** The side they sign in on (website Login `role`). */
  role?: 'tourist' | 'provider';
  /** They ticked I Agree (Terms, Privacy Policy, 18 or older); the server keeps the date once. */
  consent?: boolean;
}) {
  const res = await api.post<OtpVerifyResponse>('/api/auth/otp/verify', input);
  await setToken(res.token);
  return res;
}

/**
 * The caller's own invite code and how many accounts it has actually brought in.
 *
 * The code used to be built on the client as `${firstName}-1D`, which collided between any two
 * users sharing a first name and matched nothing on the server, because the server had no
 * referral concept at all. It is now issued and counted server-side.
 */
export function getReferrals() {
  return api.get<{ code: string; joined: number; reward_days: number }>(
    '/api/users/me/referrals',
    { auth: true }
  );
}

export function getVouchers() {
  return api.get<VoucherDTO[]>('/api/users/me/vouchers', { auth: true });
}

export function me() {
  return api.get<{ user: UserDTO }>('/api/auth/me', { auth: true });
}

export async function signOut() {
  await setToken(null);
}

/**
 * Sign in or register with a Google ID token. The server verifies the token
 * with Google, finds or creates the user, and returns a JWT session.
 */
export async function googleSignIn(
  idToken: string,
  role: 'tourist' | 'provider' = 'tourist'
): Promise<GoogleSignInResponse> {
  const res = await api.post<GoogleSignInResponse>('/api/auth/google', {
    idToken,
    role,
  });
  await setToken(res.token);
  return res;
}

/**
 * Sign in with Apple (iPhone). Apple shares the person's name on the first sign-in only, so it is
 * passed along when present. `rawNonce` is the value whose SHA-256 was given to Apple.
 */
export async function appleSignIn(input: {
  identityToken: string;
  rawNonce: string;
  name?: string | null;
  role?: 'tourist' | 'provider';
}): Promise<GoogleSignInResponse> {
  const res = await api.post<GoogleSignInResponse>('/api/auth/apple', {
    identity_token: input.identityToken,
    raw_nonce: input.rawNonce,
    name: input.name || undefined,
    role: input.role ?? 'tourist',
  });
  await setToken(res.token);
  return res;
}

/* ── Account ─────────────────────────────────────────────────────────────── */

/** Only `name`, `email`, `language`, `avatar` and `interests` are writable — the server ignores the rest. */
export async function updateProfile(patch: {
  name?: string;
  /** null removes it, as the website sends a cleared email. */
  email?: string | null;
  language?: string;
  /** A public image URL, or null to remove the photo. */
  avatar?: string | null;
  /** Ids from the vibe screen; replaces the stored list. */
  interests?: string[];
  /** The traveller profile; null clears a field. Age is in years. */
  whatsapp?: string | null;
  gender?: string | null;
  age?: number | null;
  address?: string | null;
  pincode?: string | null;
  liked_foods?: string[];
  traveller_type?: string | null;
  diet?: string | null;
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

/** What the server's smart search understood (backend lib/search.ts). */
export type SearchInterpretation = {
  type: string | null;
  max_price: number | null;
  cheapest_first?: boolean;
  terms: string[];
  corrected: string | null;
};

/**
 * A ride search, for drivers (GET /api/listings, server lib/driverMatch.ts): the trip, the place
 * filter and the traveller's position. The server weighs every driver and pages after, and sends
 * each one's `trip_match` and `distance_km`. The position is rounded to about a kilometre.
 */
export type RideQuery = { from?: string; to?: string; place?: string; near?: { lat: number; lng: number } | null; within?: number | null };
function putRide(qs: URLSearchParams, ride?: RideQuery) {
  if (!ride) return;
  if (ride.from?.trim()) qs.set('from', ride.from.trim());
  if (ride.to?.trim()) qs.set('to', ride.to.trim());
  if (ride.place?.trim()) qs.set('place', ride.place.trim());
  if (ride.near) {
    qs.set('near_lat', ride.near.lat.toFixed(2));
    qs.set('near_lng', ride.near.lng.toFixed(2));
    if (ride.within) qs.set('within', String(ride.within));
  }
}

/** A search: results best match first, and what the words were read as. */
export async function searchListings(params: { q: string; type?: string; limit?: number; signal?: AbortSignal; ride?: RideQuery }) {
  const qs = new URLSearchParams({ q: params.q, limit: String(params.limit ?? 60) });
  if (params.type) qs.set('type', params.type);
  if (params.type === 'driver') putRide(qs, params.ride);
  const res = await api.get<{ items: ListingDTO[]; search?: SearchInterpretation }>(`/api/listings?${qs}`, {
    signal: params.signal,
  });
  // aangan Verified homestays, drivers and guides first; the rest keep the server's best-match order.
  return { items: verifiedFirst(res.items ?? []), search: res.search ?? null };
}

export async function listListings(params: {
  type?: string;
  q?: string;
  limit?: number;
  signal?: AbortSignal;
  ride?: RideQuery;
}): Promise<ListingDTO[]> {
  // No server configured: the bundled sample listings (src/data/sampleListings.ts).
  if (API_BASE === null) return verifiedFirst(sampleListings(params));
  const qs = new URLSearchParams();
  if (params.type) qs.set('type', params.type);
  if (params.q) qs.set('q', params.q);
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.type === 'driver') putRide(qs, params.ride);
  const suffix = qs.toString() ? `?${qs}` : '';
  const res = await api.get<{ items: ListingDTO[] }>(`/api/listings${suffix}`, {
    signal: params.signal,
  });
  return verifiedFirst(res.items ?? []);
}

export async function getListing(id: string, signal?: AbortSignal): Promise<ListingDTO> {
  // Sent with the session when there is one: a homestay's or driver's number is only released to
  // the host, an admin, or a guest with a confirmed booking, and the server cannot tell which
  // without the token. Anonymous callers still get the listing, just without the number.
  if (API_BASE === null) {
    const sample = sampleListing(id);
    if (sample) return sample;
    throw new ApiError(404, 'Not found');
  }
  const res = await api.get<{ item: ListingDTO }>(`/api/listings/${id}`, { signal, auth: true });
  return res.item;
}

/** How many listings a traveller can find: About's "places mapped so far" (GET /listings/count). */
export async function listingsCount(signal?: AbortSignal): Promise<number> {
  const res = await api.get<{ count: number }>('/api/listings/count', { signal });
  return res.count;
}

/**
 * Nights on a homestay that are already booked or held, for the window given. Dates and a coarse
 * state only. Any range returned overlaps the window, so a non-empty list means "not free".
 */
export async function listingAvailability(
  id: string,
  from: string,
  to: string,
  signal?: AbortSignal
): Promise<{ check_in: string; check_out: string; state: 'booked' | 'hold'; mine?: boolean }[]> {
  const qs = new URLSearchParams({ from, to });
  // Signed in, the server marks the traveller's own held nights `mine`.
  const res = await api.get<{
    ranges: { check_in: string; check_out: string; state: 'booked' | 'hold'; mine?: boolean }[];
  }>(`/api/listings/${id}/availability?${qs}`, { signal, auth: true });
  return res.ranges ?? [];
}

/* ── Bookings ────────────────────────────────────────────────────────────── */

export async function createBooking(input: {
  listing_id: string;
  listing_type: string;
  check_in?: string;
  check_out?: string;
  guests?: number;
  notes?: string;
  voucher_id?: string;
  /** A driver booking's route, from the driver's own routes. */
  route_name?: string;
  /** A guide booking: which of the guide's services. */
  services?: string[];
}): Promise<BookingDTO> {
  const res = await api.post<{ booking: BookingDTO }>('/api/bookings', input, { auth: true });
  return res.booking;
}

export async function myBookings(signal?: AbortSignal): Promise<MyBookingDTO[]> {
  const res = await api.get<{ items: MyBookingDTO[] }>('/api/bookings/me', { auth: true, signal });
  return res.items ?? [];
}

/**
 * Confirms a booking under the listing lock and tells both sides. Free with the aangan pass;
 * without it the server answers 402 `fee_required` and the booking waits for the ₹1 fee
 * (`payBookingFee`) or the pass. A 409 means the dates went to another guest first (the booking
 * is then cancelled) or the host is not taking bookings.
 */
export async function checkoutBooking(id: string): Promise<BookingDTO> {
  const res = await api.post<{ booking: BookingDTO }>(`/api/bookings/${id}/checkout`, undefined, {
    auth: true,
  });
  return res.booking;
}

export function cancelBooking(id: string) {
  return api.patch<CancelResponse>(`/api/bookings/${id}/cancel`, undefined, { auth: true });
}

/* ── Payments ────────────────────────────────────────────────────────────── */

/**
 * The backend's fixed-price flows. Base prices live server-side in `config.AMOUNTS` and are never
 * sent by the client (src/lib/prices.ts):
 *   platform_support      ₹1    — the aangan pass, first year, GST included; ₹12 every year after
 *   booking_commission    ₹1    — the convenience fee on one booking without the pass (GST included: exactly ₹1)
 *   listing_plan          ₹499  — one listing's first year (₹588.82 with GST): homestays, drivers and guides; ₹99 (₹116.82) for a cafe; shops free
 *   listing_renewal       ₹499  — that listing's next year, the same price. Reference: the listing id.
 *   provider_registration ₹499  — the sign-up's first payment; the server settles one listing's year with it (reference: provider id)
 *   provider_renewal      ₹499  — the older business-wide renewal; now renews one listing (the earliest-expiring)
 */
export type PaymentFlow =
  | 'platform_support'
  | 'booking_commission'
  | 'listing_plan'
  | 'listing_renewal'
  | 'provider_registration'
  | 'provider_renewal'
  | 'donation';

export type OrderResponse = {
  mock: boolean;
  key_id: string;
  order: { id: string; amount: number; currency: string };
  amount: number;
  breakup?: PriceBreakup | null;
};

/**
 * `gst` (host plan flows only, as the website sends it): { gstin, legal_name } invoices the plan to
 * that GST registration and saves it on the business; null clears it; left out keeps what is saved.
 * An invalid GSTIN is a 400 with code `invalid_gstin`.
 */
export function createOrder(flow: PaymentFlow, referenceId: string, gst?: GstPayload) {
  return api.post<OrderResponse>(
    '/api/payments/order',
    { flow, reference_id: referenceId, ...(gst !== undefined ? { gst } : {}) },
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

/** Confirms a Razorpay payment server-side. Nothing settles until this signature checks out. */
export function verifyPayment(input: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  flow: PaymentFlow;
  reference_id: string;
}) {
  return api.post<{ ok: boolean; status: string; already: boolean }>(
    '/api/payments/verify',
    input,
    { auth: true }
  );
}

/** What each flow is called on the Razorpay sheet, so the payer knows what they are paying for. */
const FLOW_DESCRIPTION: Record<PaymentFlow, string> = {
  platform_support: 'aangan pass · 1 year',
  booking_commission: 'Convenience fee · one booking',
  listing_plan: 'aangan membership · first year',
  listing_renewal: 'aangan membership · 1 year',
  provider_registration: 'aangan host plan · first year',
  provider_renewal: 'aangan host plan · 1 year',
  donation: 'Donation to aangan',
};

/**
 * What each flow may charge, as the app shows it before paying. The server creates the order, but
 * checking it here stops a mismatched server from charging a figure the payer was never shown.
 * The pass has two prices (₹1 the first year, ₹12 after; the server picks one from the payer's
 * history), and a host plan two (₹588.82 for homestays, drivers and guides, ₹116.82 for cafes; the
 * server picks one from the listing's or business's type).
 */
const EXPECTED_ORDER_AMOUNTS: Partial<Record<PaymentFlow, number[]>> = {
  provider_registration: [flowBreakup('provider_registration').total, flowBreakup('host_plan_small').total], // ₹588.82 / ₹116.82
  provider_renewal: [flowBreakup('provider_renewal').total, flowBreakup('host_plan_small').total], // ₹588.82 / ₹116.82
  listing_plan: [flowBreakup('listing_plan').total, flowBreakup('host_plan_small').total], // ₹588.82 / ₹116.82
  listing_renewal: [flowBreakup('listing_renewal').total, flowBreakup('host_plan_small').total], // ₹588.82 / ₹116.82
  platform_support: [flowBreakup('platform_support').total, flowBreakup('platform_support_renewal').total], // ₹1 / ₹12
  booking_commission: [flowBreakup('booking_commission').total], // ₹1, GST included
};

/**
 * The Razorpay sheet reported success but /payments/verify did not answer cleanly. The payment
 * is probably fine and the webhook will settle it, so callers should check the server's state
 * rather than invite the payer to pay again.
 */
export class PaymentUnconfirmed extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaymentUnconfirmed';
  }
}

/**
 * Takes a fixed-price flow all the way to settled, against either kind of server.
 *
 * A mock server settles through /payments/mock/complete. A real one returns a live gateway order,
 * which goes through the Razorpay sheet and then /payments/verify — and only that verify call,
 * which recomputes the HMAC server-side, actually settles anything. A client cannot activate a
 * pass or a host plan by claiming success.
 *
 * The amount is never sent from here. It lives in the server's own table and is baked into the
 * order before this function sees it.
 */
export async function payFixedFlow(
  flow: PaymentFlow,
  referenceId: string,
  prefill?: CheckoutPrefill,
  /** The total the payer was shown, when the screen showed the server's own figure for this one. */
  shownTotal?: number,
  /** A host plan's optional GST details (createOrder). */
  gst?: GstPayload
): Promise<void> {
  const order = await createOrder(flow, referenceId, gst);
  const expected = shownTotal !== undefined ? [shownTotal] : EXPECTED_ORDER_AMOUNTS[flow];
  if (expected !== undefined && !expected.includes(order.amount)) {
    throw new Error(
      `The price on the server (${rupees(order.amount)}) does not match the price shown (${expected.map(rupees).join(' or ')}). Nothing was charged; please update the app.`
    );
  }

  if (order.mock) {
    await completeMockPayment({ order_id: order.order.id, flow, reference_id: referenceId });
    return;
  }

  const result = await openCheckout(order, FLOW_DESCRIPTION[flow], prefill);
  try {
    await verifyPayment({
      razorpay_order_id: result.razorpay_order_id,
      razorpay_payment_id: result.razorpay_payment_id,
      razorpay_signature: result.razorpay_signature,
      flow,
      reference_id: referenceId,
    });
  } catch (err) {
    // The money has already moved. A dropped connection here does not mean the payment failed:
    // Razorpay's webhook settles the same order server-side a moment later.
    throw new PaymentUnconfirmed((err as Error).message);
  }
}

/**
 * Buys the aangan pass for a year (₹1 the first time, ₹12 after, GST included): every booking then
 * confirms free, and saved places and reviews open up. The reference is the payer's own user id,
 * which the server checks against the bearer token before it will create the order.
 */
export function buySupportPass(userId: string, prefill?: CheckoutPrefill) {
  return payFixedFlow('platform_support', userId, prefill);
}

/** The ₹1 convenience fee (GST included) on one booking, for a traveller without the pass. Paying it confirms the booking. */
export function payBookingFee(bookingId: string, prefill?: CheckoutPrefill) {
  return payFixedFlow('booking_commission', bookingId, prefill);
}

/**
 * A donation of the giver's own amount (paise; ₹10 to ₹1,00,000, checked again by the server).
 * The only flow whose amount is sent from here, as the website's Donate page does. It grants
 * nothing. Resolves to the amount the server's order (or its record) says was paid.
 */
export async function payDonation(userId: string, amountPaise: number, prefill?: CheckoutPrefill): Promise<number> {
  const order = await api.post<OrderResponse>(
    '/api/payments/order',
    { flow: 'donation', reference_id: userId, amount: amountPaise },
    { auth: true }
  );
  if (order.mock) {
    const res = await api.post<{ ok: boolean; record?: { amount?: number } }>(
      '/api/payments/mock/complete',
      { order_id: order.order.id, flow: 'donation', reference_id: userId },
      { auth: true }
    );
    return res?.record?.amount ?? order.amount;
  }
  const result = await openCheckout(order, FLOW_DESCRIPTION.donation, prefill);
  try {
    await verifyPayment({
      razorpay_order_id: result.razorpay_order_id,
      razorpay_payment_id: result.razorpay_payment_id,
      razorpay_signature: result.razorpay_signature,
      flow: 'donation',
      reference_id: userId,
    });
  } catch (err) {
    throw new PaymentUnconfirmed((err as Error).message);
  }
  return order.amount;
}

/** A booking that is waiting for the ₹1 fee or the pass before it can be confirmed. */
export class BookingFeeRequired extends Error {
  readonly bookingId: string;
  constructor(bookingId: string, message: string) {
    super(message);
    this.name = 'BookingFeeRequired';
    this.bookingId = bookingId;
  }
}

/* ── Providers ───────────────────────────────────────────────────────────── */

/**
 * Submits a provider profile.
 *
 * The row lands as `pending_payment`; it becomes `active` only once the ₹499 first-year fee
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

/**
 * The free start: turns the caller's unpaid sign-up into a live host with no payment. The listing
 * still waits for document approval. After the first bookings (the server's HOST_GRACE_BOOKINGS)
 * new bookings pause until the host pays the first year. Safe to call twice.
 */
export async function startFree(): Promise<ProviderDTO> {
  const res = await api.post<{ provider: ProviderDTO }>('/api/providers/me/start-free', {}, { auth: true });
  return res.provider;
}

/**
 * The sign-up's first payment (₹499, or ₹99 for a cafe, plus GST). Settling it flips a provider to
 * `active` and the server gives the first listing its year. From the dashboard, pay per listing
 * with payListingPlan instead.
 */
export function payProviderRegistration(providerId: string, prefill?: CheckoutPrefill, gst?: GstPayload) {
  return payFixedFlow('provider_registration', providerId, prefill, undefined, gst);
}

export function renewProviderPlan(providerId: string, prefill?: CheckoutPrefill, gst?: GstPayload) {
  return payFixedFlow('provider_renewal', providerId, prefill, undefined, gst);
}

/**
 * One listing's yearly membership (one per listing, 2026-11-25): `listing_plan` for its first year
 * (ends its free start), `listing_renewal` for the next one. The reference is the listing id; the
 * server prices it by the listing's type. `shownTotal` is the plan.price.total the card showed.
 */
export function payListingPlan(
  listingId: string,
  flow: 'listing_plan' | 'listing_renewal',
  shownTotal?: number,
  prefill?: CheckoutPrefill,
  gst?: GstPayload
) {
  return payFixedFlow(flow, listingId, prefill, shownTotal, gst);
}

/** How many booking requests wait for the host's Accept or Decline (the Bookings tab's badge). */
export async function providerWaitingCount(signal?: AbortSignal): Promise<number> {
  const res = await api.get<{ waiting: number }>('/api/bookings/provider/waiting', { auth: true, signal });
  return Number(res.waiting) || 0;
}

/** Bookings against every listing this provider owns, with the guest's contact details. */
export function providerBookings(signal?: AbortSignal) {
  return api.get<ProviderInboxDTO>('/api/bookings/provider', { auth: true, signal });
}

/**
 * Accepts a booking request. Host or admin only.
 *
 * Accepting is not confirming — payment still confirms. What it does is take the dates off the
 * market unconditionally, where a pending booking only holds them for the checkout window.
 */
export async function acceptBooking(id: string): Promise<BookingDTO> {
  const res = await api.patch<{ booking: BookingDTO }>(`/api/bookings/${id}/confirm`, undefined, {
    auth: true,
  });
  return res.booking;
}

/**
 * The host declines a request or cancels an accepted or confirmed booking, with a reason from the
 * host's list and an optional note (website ProviderDashboard: PATCH /bookings/:id/cancel,
 * `as: 'host'` so a host who booked their own listing is still read as the host).
 */
export function hostCancelBooking(id: string, reason: string, note: string) {
  return api.patch<CancelResponse>(`/api/bookings/${id}/cancel`, { reason, note, as: 'host' }, { auth: true });
}

/**
 * The traveller's own cancel (website TripCard): a request the host has not said yes to, or an
 * accepted one not yet confirmed, is cancelled at once, with the reason.
 */
export function guestCancelBooking(id: string, reason: string, note: string) {
  return api.patch<CancelResponse>(`/api/bookings/${id}/cancel`, { reason, note }, { auth: true });
}

/** A confirmed booking: ask the host to accept the cancellation (they accept or keep it). */
export function askToCancel(id: string, reason: string, note: string) {
  return api.post<{ booking: BookingDTO }>(`/api/bookings/${id}/cancel-request`, { reason, note }, { auth: true });
}

/** Take back the request to cancel: the booking stands. */
export function withdrawCancelRequest(id: string) {
  return api.delete<{ booking: BookingDTO }>(`/api/bookings/${id}/cancel-request`, { auth: true });
}

/** The guest never came: the booking closes and does not count as a completed trip. */
export function markNoShow(id: string) {
  return api.post<{ booking: BookingDTO }>(`/api/bookings/${id}/no-show`, undefined, { auth: true });
}

/** The host answers a guest's request to cancel a confirmed booking: accept (cancelled) or keep it. */
export function answerCancelRequest(id: string, answer: 'accept' | 'keep') {
  return api.post<{ booking: BookingDTO }>(`/api/bookings/${id}/cancel-request/${answer}`, undefined, { auth: true });
}

/**
 * Edits the caller's provider profile. Type and status are not writable. `upi` is stored with the
 * profile ('' removes it), so a payout id no longer lives only on the device.
 */
export async function updateProvider(patch: {
  business_name?: string;
  description?: string;
  location?: string;
  contact_phone?: string;
  price_from?: number;
  upi?: string;
  latitude?: number | null;
  longitude?: number | null;
}): Promise<ProviderDTO> {
  const res = await api.patch<{ provider: ProviderDTO }>('/api/providers/me', patch, {
    auth: true,
  });
  return res.provider;
}

/** The onboarding checklist and KYC state the website's provider dashboard shows. */
export function providerProfile(signal?: AbortSignal) {
  return api.get<ProviderProfileDTO>('/api/providers/me/profile', { auth: true, signal });
}

export async function kycDocuments(signal?: AbortSignal): Promise<KycDocDTO[]> {
  const res = await api.get<{ documents: KycDocDTO[] }>('/api/providers/me/kyc', {
    auth: true,
    signal,
  });
  return res.documents ?? [];
}

/**
 * Uploads or replaces one KYC document. `file` is a `data:<mime>;base64,…` URL.
 *
 * The server checks the declared type against the file's actual magic bytes and caps it at 5 MB,
 * so a mismatch or an oversized scan comes back as a 400 with a usable message rather than a
 * silent failure. A 503 means the storage backend is down — not the provider's fault, and worth
 * saying so rather than implying their document was rejected.
 */
export async function uploadKycDocument(input: {
  doc_type: string;
  file: string;
  filename: string;
}, onProgress?: (pct: number) => void): Promise<KycDocDTO> {
  if (onProgress) {
    // The same request, sent through XMLHttpRequest so the screen can show how much has gone.
    const res = await uploadWithProgress<{ document: KycDocDTO }>('/api/providers/me/kyc', JSON.stringify(input),
      { 'Content-Type': 'application/json' }, onProgress, 180_000);
    return res.document;
  }
  const res = await api.upload<{ document: KycDocDTO }>('/api/providers/me/kyc', input, {
    auth: true,
  });
  return res.document;
}

/**
 * POST with upload progress (0 to 100), for the Documents screen's per-file bar (the website's
 * onUploadProgress). fetch has no upload progress, XMLHttpRequest does, on iOS, Android and web.
 * Same headers, body and errors as the ordinary client (client.ts request).
 */
async function uploadWithProgress<T>(
  path: string,
  body: string | Blob,
  headers: Record<string, string>,
  onProgress: (pct: number) => void,
  timeoutMs: number
): Promise<T> {
  if (!API_BASE) throw new ApiError(0, 'Could not reach the server. Check your connection.');
  const base = API_BASE;
  const token = await getToken();
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${base}${path}`);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.setRequestHeader('X-Aangan-Mode', getRequestSide());
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.timeout = timeoutMs;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total) onProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
    };
    xhr.onload = () => {
      let parsed: { detail?: string; code?: string } | null = null;
      try {
        parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        parsed = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        if (parsed === null && xhr.responseText) reject(new ApiError(xhr.status, 'The server returned a response we could not read.'));
        else resolve(parsed as T);
        return;
      }
      reject(new ApiError(xhr.status, parsed?.detail || `Request failed (${xhr.status}).`, parsed?.code, parsed));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Could not reach the server. Check your connection.'));
    xhr.ontimeout = () => reject(new ApiError(0, 'The upload timed out. It may still have gone through — check before sending it again.'));
    xhr.send(body);
  });
}

/**
 * The owner's own uploaded document, for its thumbnail. The file is private: GET
 * /providers/kyc/:id/file answers only the owner or an admin, so it goes with the login, as the
 * website's fetchKycFile does. Returns a URI an <Image> can show (a blob: URL on web, a data: URL
 * on a phone); call `release` when the thumbnail goes.
 */
export async function fetchKycFile(docId: string): Promise<{ uri: string; release: () => void }> {
  if (!API_BASE) throw new ApiError(0, 'Could not reach the server. Check your connection.');
  const token = await getToken();
  const res = await fetch(`${API_BASE}/api/providers/kyc/${encodeURIComponent(docId)}/file`, {
    headers: { 'X-Aangan-Mode': getRequestSide(), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!res.ok) throw new ApiError(res.status, `Request failed (${res.status}).`);
  const blob = await res.blob();
  if (Platform.OS === 'web') {
    const uri = URL.createObjectURL(blob);
    return { uri, release: () => URL.revokeObjectURL(uri) };
  }
  const uri = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(blob);
  });
  return { uri, release: () => {} };
}

/**
 * Uploads or replaces a verification video (the driver's vehicle clip). Sent as the raw file, not
 * base64 in JSON, so a phone recording is not inflated by a third. The server accepts MP4, MOV
 * and WebM up to 25 MB and checks the file's own header against the declared type.
 */
export async function uploadKycVideo(input: {
  doc_type: string;
  video: Blob;
  contentType: string;
  filename: string;
}, onProgress?: (pct: number) => void): Promise<KycDocDTO> {
  if (onProgress) {
    const res = await uploadWithProgress<{ document: KycDocDTO }>(
      `/api/providers/me/kyc/video?doc_type=${encodeURIComponent(input.doc_type)}`, input.video,
      { 'Content-Type': input.contentType, 'X-Filename': input.filename }, onProgress, 600_000);
    return res.document;
  }
  const res = await api.uploadRaw<{ document: KycDocDTO }>(
    `/api/providers/me/kyc/video?doc_type=${encodeURIComponent(input.doc_type)}`,
    {
      body: input.video,
      contentType: input.contentType,
      headers: { 'X-Filename': input.filename },
    },
    { auth: true }
  );
  return res.document;
}

/**
 * Verifies the host's pin from a Google Maps link. The server reads the coordinates out of the
 * link, checks they are inside the Darjeeling area, and saves them on the profile and listings.
 */
export async function verifyLocation(mapsUrl: string): Promise<{
  verified: true;
  latitude: number;
  longitude: number;
  maps_url: string;
  verified_at: string;
}> {
  const res = await api.post<{
    location: { verified: true; latitude: number; longitude: number; maps_url: string; verified_at: string };
  }>('/api/providers/me/location/verify', { maps_url: mapsUrl }, { auth: true });
  return res.location;
}

/**
 * Confirms a café's or shop's location from the phone's own GPS reading, taken in the premises.
 * The server checks the reading is inside the area we serve and precise enough to mean something;
 * it sets the verified pin on the host and on every listing they own.
 */
export async function verifyLiveLocation(reading: {
  latitude: number;
  longitude: number;
  accuracy: number;
  mocked?: boolean;
}): Promise<{ verified: true; latitude: number; longitude: number; accuracy_m: number; verified_at: string }> {
  const res = await api.post<{
    location: { verified: true; latitude: number; longitude: number; accuracy_m: number; verified_at: string };
  }>('/api/providers/me/location/live', reading, { auth: true });
  return res.location;
}

/**
 * Verifies ONE listing's pin from a Google Maps link. Unlike `verifyLocation`, which stamps a
 * single pin on every listing the host owns, this moves only the named listing, so a host with a
 * homestay and a café in different places can pin each correctly.
 */
export async function verifyListingLocation(
  listingId: string,
  mapsUrl: string
): Promise<{ verified: true; latitude: number; longitude: number; maps_url: string; verified_at: string }> {
  const res = await api.post<{
    location: { verified: true; latitude: number; longitude: number; maps_url: string; verified_at: string };
  }>(`/api/listings/${listingId}/location/verify`, { maps_url: mapsUrl }, { auth: true });
  return res.location;
}

export function deleteKycDocument(docType: string) {
  return api.delete<{ ok: boolean }>(`/api/providers/me/kyc/${docType}`, { auth: true });
}

/* ── Listing management ──────────────────────────────────────────────────── */

/**
 * Creates a listing owned by the caller's provider profile.
 *
 * `provider_id` is deliberately not sent: the server resolves it from the bearer token for
 * anyone who is not an admin, so a client cannot file a listing under someone else's provider.
 * `spot` is admin-only and will 403 — those are curated editorial content, not a business.
 */
export async function createListing(input: {
  title: string;
  type: BusinessType;
  description: string;
  location: string;
  price?: number;
  image?: string;
  tags?: string[];
  latitude?: number | null;
  longitude?: number | null;
  extras?: Record<string, unknown>;
}): Promise<ListingDTO> {
  const res = await api.post<{ item: ListingDTO }>('/api/listings', input, { auth: true });
  return res.item;
}

/** `type` is absent by design — the server refuses to re-type a listing after it exists. */
export async function updateListing(
  id: string,
  patch: {
    title?: string;
    description?: string;
    location?: string;
    price?: number;
    image?: string;
    tags?: string[];
    /** Moving the pin clears a Google Maps verification on the server. */
    latitude?: number | null;
    longitude?: number | null;
    extras?: Record<string, unknown>;
  }
): Promise<ListingDTO> {
  const res = await api.patch<{ item: ListingDTO }>(`/api/listings/${id}`, patch, { auth: true });
  return res.item;
}

export function deleteListing(id: string) {
  return api.delete<{ ok: boolean }>(`/api/listings/${id}`, { auth: true });
}

/**
 * Saves the host's business profile (backend lib/hostProfile.ts): the per-type `profile` fields,
 * plus the cover photo, name and phone. The server checks each field and copies them onto the
 * host's listings, and answers with what is still needed before approval.
 */
export async function saveBusinessProfile(body: {
  profile: Record<string, unknown>;
  business_name?: string;
  contact_phone?: string;
  cover_image?: string;
}): Promise<ProviderDTO> {
  const res = await api.patch<{ provider: ProviderDTO }>('/api/providers/me', body, { auth: true });
  return res.provider;
}

export type OwnerDTO = {
  id: string;
  name: string | null;
  phone: string;
  joined: boolean;
  role: 'owner' | 'co_owner';
  you?: boolean;
  created_at: string;
};

/** Everyone who runs this business (the board's "Multiple Owners"), main owner first. */
export async function listOwners(): Promise<{ access: 'owner' | 'co_owner'; max_co_owners: number; owners: OwnerDTO[] }> {
  return api.get('/api/providers/me/owners', { auth: true });
}

/** Main owner only: adds a co-owner by phone. They get the business side when they sign in. */
export async function addOwner(phone: string, name?: string): Promise<OwnerDTO[]> {
  const res = await api.post<{ owners: OwnerDTO[] }>('/api/providers/me/owners', { phone, name }, { auth: true });
  return res.owners;
}

/** Main owner removes a co-owner, or a co-owner removes themself (leaves). */
export async function removeOwner(id: string): Promise<OwnerDTO[]> {
  const res = await api.delete<{ owners: OwnerDTO[] }>(`/api/providers/me/owners/${encodeURIComponent(id)}`, { auth: true });
  return res.owners;
}

export type HostFeedbackDTO = { id: string; message: string; status: string; created_at: string };

/** The host's recent feedback to the aangan team, newest first (GET /host-feedback). */
export async function myHostFeedback(signal?: AbortSignal): Promise<HostFeedbackDTO[]> {
  const res = await api.get<{ items: HostFeedbackDTO[] }>('/api/host-feedback', { auth: true, signal });
  return res.items ?? [];
}

/** Sends the aangan team a note from the host, 10 to 2,000 characters (POST /host-feedback). */
export async function sendHostFeedback(message: string): Promise<HostFeedbackDTO> {
  const res = await api.post<{ feedback: HostFeedbackDTO }>('/api/host-feedback', { message }, { auth: true });
  return res.feedback;
}

/** Stores a base64 image and returns its public URL, for use as a listing's `image`. */
export async function uploadListingImage(file: string, filename: string): Promise<string> {
  const res = await api.upload<{ url: string }>('/api/listings/upload', { file, filename }, {
    auth: true,
  });
  return fixMediaUrl(res.url);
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
  // can_review: may this reader write one (null when signed out). `stay_required` is a homestay,
  // driver or guide they have no completed booking with (audit 2026-11-08).
  return api.get<{ summary: ReviewSummaryDTO; reviews: ReviewDTO[]; can_review?: { allowed: boolean; code?: 'stay_required' | 'support_required' } | null }>(
    `/api/reviews/listing/${listingId}`,
    // Sent when signed in so the server can leave out reviews by people this reader blocked.
    { signal, auth: true }
  );
}

export async function postReview(input: {
  listing_id: string;
  rating: number;
  comment?: string;
  /** Photo URLs, already uploaded (website ReviewsSection). */
  photos?: string[];
}): Promise<ReviewDTO> {
  const res = await api.post<{ review: ReviewDTO }>('/api/reviews', input, { auth: true });
  return res.review;
}

/** Matches MAX_REVIEW_PHOTOS in backend/src/routes/reviews.ts (website ReviewsSection). */
export const MAX_REVIEW_PHOTOS = 6;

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

/**
 * Place suggestions beyond the bundled list. The server proxies Nominatim with a cache and a
 * rate limit, and refuses queries under three characters.
 */
export async function geocodeSearch(
  q: string,
  signal?: AbortSignal
): Promise<{ display_name: string; lat: number; lon: number }[]> {
  const res = await api.get<{ results: { display_name: string; lat: number; lon: number }[] }>(
    `/api/geocode/search?q=${encodeURIComponent(q)}`,
    { signal }
  );
  return res.results ?? [];
}

/** A short street or area name for a map pin (GET /api/geocode/reverse), as the website names a pin. */
export async function reverseGeocode(lat: number, lon: number, signal?: AbortSignal): Promise<string | null> {
  const res = await api.get<{ name?: string }>(`/api/geocode/reverse?lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`, { signal });
  return res.name ? String(res.name).slice(0, 200) : null;
}

/* ── Promotions & host stats ─────────────────────────────────────────────── */

export type PromotionDTO = {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  image: string;
  /** An in-app path such as `/category/homestay`. */
  link: string;
};

/** The home-screen "Trending" cards, admin-editable. Empty means "use the built-in set". */
export async function listPromotions(signal?: AbortSignal): Promise<PromotionDTO[]> {
  const res = await api.get<{ items: PromotionDTO[] }>('/api/promotions', { signal });
  return res.items ?? [];
}

export type ProviderStatsDTO = {
  listings: number;
  review_count: number;
  average_rating: number;
  bookings: { total: number; confirmed: number; accepted: number; pending: number; cancelled: number } | number;
  /** The board's per-type dashboard figures (backend lib/hostStats.ts). Absent on older servers. */
  completed?: number;
  ongoing?: number;
  upcoming?: number;
  guests_served?: number;
  ongoing_guests?: number;
  upcoming_guests?: number;
  km_covered?: number;
  locations_covered?: string[];
  unknown_route_trips?: number;
  recent_reviews?: { rating: number; comment: string; author: string; created_at: string; listing_title: string }[];
  points?: number;
  /** What each way of earning is worth, and what was earned so far ("How points work"). */
  points_rules?: Partial<Record<'completedBooking' | 'review' | 'fiveStarReview' | 'verified' | 'profileComplete', number>>;
  points_breakdown?: Partial<Record<'bookings' | 'reviews' | 'verified' | 'profile', number>>;
};

/** A host's public page: the mini-site, their listings, reviews and contact line. */
export type HostPageDTO = {
  page: {
    type: string; slug: string; path: string; name: string; hostName?: string; avatar?: string; cover?: string;
    member: boolean; verified: boolean; experienceYears?: number; joinedAt?: string; rating?: number; reviewCount?: number;
    location?: string; latitude?: number | null; longitude?: number | null; about?: string; video?: string;
    languages?: string[]; items: { name: string; price: number; unit?: string; photo?: string }[]; gallery: string[];
    available: boolean; homeDelivery?: boolean;
    /** The host's layout (Customise your page): headline, notice, section order, hidden sections, Ask to book listing. */
    site?: SiteLayout;
    /** The business colour (a palette key or "#RRGGBB", profile.theme); absent means aangan's own. */
    theme?: string;
  };
  contact: { phone: string | null; whatsapp: string | null; locked: boolean };
  listings: {
    id: string; title: string; type: string; location: string; price: number; image: string; extras?: Record<string, any>;
    description?: string; available?: boolean; live?: boolean; rating?: number; review_count?: number;
  }[];
  reviews: { id: string; rating: number; comment: string; author: string; created_at: string }[];
  not_live?: boolean;
  own?: boolean;
};

export function hostPage(type: string, slug: string, signal?: AbortSignal) {
  return api.get<HostPageDTO>(`/api/providers/page/${encodeURIComponent(type)}/${encodeURIComponent(slug)}`, { auth: true, signal });
}

/** The old /business/<id> address (GET /providers/public/:id): the business, its page path and listings. */
export type PublicBusinessDTO = {
  business: {
    id: string; name: string; type: string; slug?: string | null; page_path?: string | null;
    description?: string | null; location?: string | null; images?: string[] | null; created_at?: string;
  };
  listings: { id: string; title: string; type: string; description?: string; location: string; price: number | null; image: string | null; extras?: Record<string, any> }[];
};

export function publicBusiness(id: string, signal?: AbortSignal) {
  return api.get<PublicBusinessDTO>(`/api/providers/public/${encodeURIComponent(id)}`, { signal });
}

export type DeliveryRequestDTO = {
  id: string; listing_id: string; listing_title?: string; items: { name: string; qty: number; price?: number }[];
  address: string; phone: string; note: string; status: string; host_note?: string | null; created_at: string;
  customer?: { name: string };
};

export async function requestDelivery(input: { listing_id: string; items: { name: string; qty: number; price?: number }[]; address: string; phone?: string; note?: string }) {
  return (await api.post<{ request: DeliveryRequestDTO }>('/api/deliveries', input, { auth: true })).request;
}
export async function myDeliveries() {
  return (await api.get<{ items: DeliveryRequestDTO[] }>('/api/deliveries/mine', { auth: true })).items ?? [];
}
export async function hostDeliveries() {
  return (await api.get<{ items: DeliveryRequestDTO[] }>('/api/deliveries/host', { auth: true })).items ?? [];
}
export function answerDelivery(id: string, status: 'accepted' | 'declined' | 'delivered', host_note?: string) {
  return api.patch<{ request: DeliveryRequestDTO }>(`/api/deliveries/${encodeURIComponent(id)}`, { status, host_note }, { auth: true });
}
export function cancelDelivery(id: string) {
  return api.post<{ request: DeliveryRequestDTO }>(`/api/deliveries/${encodeURIComponent(id)}/cancel`, {}, { auth: true });
}

/** Board, after a trip: a review, then an optional suggestion for aangan tied to the booking. */
export function reviewAfterTrip(input: { listing_id: string; rating: number; comment?: string }) {
  return api.post('/api/reviews', input, { auth: true });
}
export function suggestionForAangan(message: string, bookingId?: string) {
  return api.post('/api/feedback/aangan', { message, booking_id: bookingId }, { auth: true });
}
/** The footer's feedback: a note for the aangan team (5 to 2,000 characters) and an optional 1-5 rating. */
export function sendAppFeedback(message: string, rating?: number | null) {
  return api.post('/api/feedback/aangan', { message, rating: rating ?? null }, { auth: true });
}
export async function myInviteCode(): Promise<string | null> {
  try {
    return (await api.get<{ code: string }>('/api/users/me/referrals', { auth: true })).code ?? null;
  } catch {
    return null;
  }
}

/** Headline numbers for the caller's own business, from their real listings and reviews. */
export function providerStats(signal?: AbortSignal) {
  return api.get<ProviderStatsDTO>('/api/providers/me/stats', { auth: true, signal });
}

/* ── Notifications ───────────────────────────────────────────────────────── */

/** The account's activity feed, newest first. Written server-side, so it is complete even for
 *  events that happened while the app was closed. */
export async function listNotifications(signal?: AbortSignal): Promise<NotificationDTO[]> {
  const res = await api.get<{ items: NotificationDTO[] }>('/api/notifications', {
    auth: true,
    signal,
  });
  return res.items ?? [];
}

export function markAllNotificationsRead() {
  return api.post<{ ok: boolean; updated: number }>('/api/notifications/read-all', undefined, {
    auth: true,
  });
}

export function markNotificationRead(id: string) {
  return api.patch<{ ok: boolean }>(`/api/notifications/${id}/read`, undefined, { auth: true });
}

/** Registers this device's push token so server-originated alerts can be added later. */
export function registerPushToken(token: string, platform: 'ios' | 'android' | 'web') {
  return api.post<{ ok: boolean }>('/api/users/me/push-token', { token, platform }, { auth: true });
}

export function unregisterPushToken(token: string) {
  return api.delete<{ ok: boolean }>(
    `/api/users/me/push-token?token=${encodeURIComponent(token)}`,
    { auth: true }
  );
}

/* ── Health ──────────────────────────────────────────────────────────────── */

/** Used by the connection banner to tell "server down" from "no results". */
export function health(signal?: AbortSignal) {
  return api.get<Record<string, unknown>>('/api/health', { signal });
}

/* ── App version policy ──────────────────────────────────────────────────── */

export type AppVersionPolicy = {
  min_version: string;
  latest_version: string;
  android_url: string;
  ios_url: string;
};

/** The oldest app version the server still supports, and where to get a newer one. */
export function getAppVersionPolicy(signal?: AbortSignal) {
  return api.get<AppVersionPolicy>('/api/app/version', { signal });
}

/** Site switches (GET /api/app/status). `donations` is the legal-pause switch the website's /donate reads. */
export type AppStatus = { maintenance: boolean; home_delivery: boolean; donations: boolean };

export function getAppStatus(signal?: AbortSignal) {
  return api.get<AppStatus>('/api/app/status', { signal });
}

/** What the host sign-up needs: the team's help number (null when unset) and the free bookings. */
export type HostSignupInfo = {
  support_phone: string | null;
  grace_bookings: number;
  /** Hosts live now, and up to three public ones with a photo (Home's "N are in"). */
  live_hosts?: number;
  recent_hosts?: { avatar: string }[];
};

export function getHostSignupInfo(signal?: AbortSignal) {
  return api.get<HostSignupInfo>('/api/app/host-signup', { signal });
}

/* ── Reports & blocks ────────────────────────────────────────────────────── */

export type ReportReason = 'spam' | 'fake' | 'offensive' | 'unsafe' | 'other';

/** Flags a listing or a review for the aangan team to look at. Reporting twice is harmless. */
export function reportContent(input: {
  target_type: 'listing' | 'review' | 'post' | 'plan';
  target_id: string;
  reason: ReportReason;
  details?: string;
}) {
  return api.post<{ ok: boolean }>('/api/reports', input, { auth: true });
}

export type BlockedPerson = { id: string; name: string };

/** The people this account has blocked; their reviews are hidden from it. Newest first. */
export async function listBlockedUsers(signal?: AbortSignal): Promise<BlockedPerson[]> {
  const res = await api.get<{ user_ids: string[]; users?: BlockedPerson[] }>('/api/users/me/blocks', { auth: true, signal });
  // An older server sends ids only; the list still works, just without names.
  return res.users ?? (res.user_ids ?? []).map((id) => ({ id, name: '' }));
}

export function blockUser(userId: string) {
  return api.post<{ ok: boolean }>('/api/users/me/blocks', { user_id: userId }, { auth: true });
}

export function unblockUser(userId: string) {
  return api.delete<{ ok: boolean }>(`/api/users/me/blocks/${encodeURIComponent(userId)}`, { auth: true });
}

/* ── Host feed ───────────────────────────────────────────────────────────── */

/** Mirrors MAX_POST_LEN / MAX_POST_PHOTOS in the backend's routes/posts.ts. */
export const MAX_POST_LEN = 1000;
export const MAX_POST_PHOTOS = 4;

/** What a post is (the website's lib/posts.ts POST_KINDS; POST_KINDS in the backend's routes/posts.ts). */
export const POST_KINDS = ['update', 'offer', 'event', 'photo'] as const;
export type PostKind = (typeof POST_KINDS)[number];

export type HostPostDTO = {
  id: string;
  body: string;
  /** update (the default), offer, event or photo. */
  kind?: PostKind;
  photos: string[];
  created_at: string;
  updated_at: string | null;
  author_user_id: string;
  host: { provider_id: string; name: string; type: string; location: string; image: string | null; verified: boolean };
  listing: { id: string; title: string; type: string; image: string } | null;
  like_count?: number;
  comment_count?: number;
  liked_by_me?: boolean;
  reactions?: Partial<Record<ReactionKind, number>>;
  my_reaction?: ReactionKind | null;
  /** Only on the host's own posts (GET /posts/me). */
  hidden?: boolean;
  hidden_reason?: string | null;
};

export type PostEngagement = {
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
  reactions?: Partial<Record<ReactionKind, number>>;
  my_reaction?: ReactionKind | null;
};

export type PostCommentDTO = {
  id: string;
  body: string;
  created_at: string;
  user: { id: string; name: string; avatar: string | null };
  can_delete: boolean;
};

/** React to a post (heart, wow, clap, yum), or take the reaction back with null. Returns the fresh counts. */
export function setPostReaction(id: string, kind: ReactionKind | null) {
  const path = `/api/posts/${encodeURIComponent(id)}/like`;
  return kind
    ? api.post<PostEngagement>(path, { kind }, { auth: true })
    : api.delete<PostEngagement>(path, { auth: true });
}

/** Like a post (a heart), or take it back. */
export function setPostLiked(id: string, liked: boolean) {
  return setPostReaction(id, liked ? 'heart' : null);
}

export async function fetchPostComments(id: string) {
  const res = await api.get<{ comments: PostCommentDTO[] }>(`/api/posts/${encodeURIComponent(id)}/comments`, { auth: true });
  return res.comments ?? [];
}

export async function addPostComment(id: string, body: string) {
  const res = await api.post<{ comment: PostCommentDTO }>(`/api/posts/${encodeURIComponent(id)}/comments`, { body }, { auth: true });
  return res.comment;
}

export function deletePostComment(postId: string, commentId: string) {
  return api.delete<{ ok: boolean }>(
    `/api/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
    { auth: true },
  );
}

/** The host feed, newest first. Pass `before` (the last page's next_before) for the next page. */
export function fetchFeed(opts: { before?: string | null; limit?: number } = {}, signal?: AbortSignal) {
  const q = new URLSearchParams();
  if (opts.before) q.set('before', opts.before);
  if (opts.limit) q.set('limit', String(opts.limit));
  const qs = q.toString();
  // Signed in, the server leaves out posts by people this reader blocked.
  return api.get<{ posts: HostPostDTO[]; next_before: string | null }>(`/api/posts${qs ? `?${qs}` : ''}`, { signal, auth: true });
}

export type CanPostReason = 'not_a_host' | 'not_verified' | 'plan_not_live' | null;

/** The signed-in host's own posts (hidden ones included), and whether they may post now. */
export function fetchMyPosts(signal?: AbortSignal) {
  return api.get<{ can_post: boolean; reason: CanPostReason; posts: HostPostDTO[] }>('/api/posts/me', { auth: true, signal });
}

export async function createPost(input: { body: string; photos: string[]; listing_id?: string | null; kind?: PostKind }) {
  const res = await api.post<{ post: HostPostDTO }>('/api/posts', input, { auth: true });
  return res.post;
}

export async function updatePost(id: string, input: { body?: string; photos?: string[]; listing_id?: string | null; kind?: PostKind }) {
  const res = await api.patch<{ post: HostPostDTO }>(`/api/posts/${id}`, input, { auth: true });
  return res.post;
}

export function deletePost(id: string) {
  return api.delete<{ ok: boolean }>(`/api/posts/${id}`, { auth: true });
}

/** One post by id (a shared /feed?post=<id> link whose post is not on the first page). */
export async function fetchPost(id: string, signal?: AbortSignal) {
  const res = await api.get<{ post: HostPostDTO }>(`/api/posts/${encodeURIComponent(id)}`, { auth: true, signal });
  return res.post;
}

/**
 * One listing's own Taking bookings switch, saved at once (the one the server checks), as the
 * website's My Listings and Business profile do: PATCH /listings/:id with the listing's extras and
 * `available`. The server stores `extras` whole, so the listing's stored extras are read first from
 * the host's own list (GET /bookings/provider, the list the website's switch reads them from).
 */
export async function setListingTaking(listingId: string, taking: boolean): Promise<ListingDTO> {
  const inbox = await providerBookings();
  const listing = (inbox.listings ?? []).find((l) => l.id === listingId);
  if (!listing) throw new ApiError(404, 'Listing not found');
  return updateListing(listingId, { extras: { ...((listing.extras ?? {}) as Record<string, unknown>), available: taking } });
}

/**
 * "Taking bookings" for the whole business (website ProviderDashboard setBusinessTaking): the
 * profile's `available`, which the server copies onto every listing.
 */
export async function setBusinessTaking(taking: boolean): Promise<ProviderDTO> {
  const res = await api.patch<{ provider: ProviderDTO }>('/api/providers/me', { profile: { available: taking } }, { auth: true });
  return res.provider;
}

/** Hides one notification from the list for good (the server keeps it, hidden). */
export function clearNotification(id: string) {
  return api.post<{ ok: boolean }>(`/api/notifications/${id}/clear`, undefined, { auth: true });
}

/** Hides every notification in the list (website pages/Notifications.tsx Clear all). */
export function clearAllNotifications() {
  return api.post<{ ok: boolean }>('/api/notifications/clear-all', undefined, { auth: true });
}
