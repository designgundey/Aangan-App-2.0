import { api, setToken } from './client';
import type {
  BookingDTO,
  CancelResponse,
  ListingDTO,
  OtpSendResponse,
  OtpVerifyResponse,
  UserDTO,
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

/* ── Health ──────────────────────────────────────────────────────────────── */

/** Used by the connection banner to tell "server down" from "no results". */
export function health(signal?: AbortSignal) {
  return api.get<Record<string, unknown>>('/api/health', { signal });
}
