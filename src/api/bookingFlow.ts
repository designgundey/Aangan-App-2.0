/**
 * The booking request calls the way the website makes them (components/listing-detail/
 * useBookingFlow.ts and BookingFeeModal.tsx, backend routes/bookings.ts):
 *
 *   POST /bookings              with the pass: sent to the host at once
 *                               without it: saved, not sent (`awaiting_fee`), answered with
 *                               `fee_due: true`; the fee sheet then offers ₹1 or the pass
 *   POST /bookings/:id/send     sends a saved request: free with the pass, or once the ₹1 fee is
 *                               paid (paying it sends it on the server already; this call is safe
 *                               to repeat and returns the sent request)
 *   POST /bookings/:id/checkout only for a listing no host has to accept (team-run): confirms it
 */
import { api } from './client';
import type { BookingDTO } from './types';

/** What POST /bookings and /send return for a booking, with the fields the request form sends. */
export type BookingRequestDTO = BookingDTO & {
  room_name?: string | null;
  room_price?: number | null;
  pickup_place?: string | null;
  drop_place?: string | null;
  pickup_time?: string | null;
  days?: number | null;
  /** What this request comes to (room x nights, the route's fare, or the listing's rate). */
  amount?: number;
};

/** The POST /bookings body (lib/bookingForm.ts bookingBody builds it). */
export type BookingRequestBody = {
  listing_id: string;
  listing_type: string;
  check_in?: string | null;
  check_out?: string | null;
  guests?: number;
  notes?: string;
  voucher_id?: string;
  route_name?: string;
  services?: string[];
  /** A homestay booking: the host's room, by name. Its price sets the total. */
  room?: string;
  pickup_place?: string;
  drop_place?: string;
  pickup_time?: string;
  days?: number;
};

export type CreateBookingResult = {
  booking: BookingRequestDTO;
  /** No pass: the request is saved, not sent, until the ₹1 fee is paid or the pass taken. */
  fee_due?: boolean;
  /** The fee with GST, in rupees, when `fee_due`. */
  amount?: number;
};

export async function createBookingRequest(body: BookingRequestBody): Promise<CreateBookingResult> {
  return api.post<CreateBookingResult>('/api/bookings', body, { auth: true });
}

/**
 * Sends a saved request to the host. 402 `fee_required` while there is no pass and no fee paid;
 * 409 when the dates went to another guest meanwhile, the date passed, or it was cancelled.
 */
export async function sendBooking(id: string): Promise<BookingRequestDTO> {
  const res = await api.post<{ booking: BookingRequestDTO }>(`/api/bookings/${id}/send`, undefined, { auth: true });
  return res.booking;
}
