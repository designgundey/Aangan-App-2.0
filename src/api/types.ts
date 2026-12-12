/**
 * Wire types for the 1 Darjeeling backend (Studio-1947/1darjeelingvv1).
 *
 * These mirror what the Express routes actually return, snake_case and all —
 * they are deliberately not the app's own types. `src/api/adapt.ts` is the only
 * place the two shapes meet, so a backend field rename lands in one file.
 */

/**
 * `type` discriminator on a listing row — the full set the backend accepts, matching
 * LISTING_TYPES in `backend/src/routes/listings.ts`.
 */
export type ListingType =
  | 'homestay'
  | 'driver'
  | 'guide'
  | 'shop'
  | 'cafe'
  | 'event'
  | 'spot'
  | 'biodiversity';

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
  /** How many people one booking can be for (server lib/bookingRules.ts). Older servers omit it. */
  max_guests?: number;
  image: string;
  tags: string[];
  provider_id: string;
  /** Free-form JSON. Seed data uses `amenities: string[]`, `month`, `no_reserve`. */
  extras: Record<string, unknown>;
  created_at: string;
  rating: number;
  review_count: number;
  provider_verified: boolean;
  /** The host's public page (/driver/<slug> etc.), on GET /api/listings/:id. */
  host_page_path?: string | null;
  /** This listing's own membership: true only inside a paid year (one membership per listing). */
  provider_member?: boolean;
  /** This listing's membership card number, e.g. "AGN-00042"; null on the free start. */
  member_no?: string | null;
  /** The listing's yearly plan, on GET /api/bookings/provider (older servers omit it). */
  plan?: ListingPlanDTO;
  /** A ride search (drivers): how this driver fits the trip, server lib/driverMatch.ts. */
  trip_match?: 'covers' | 'serves' | 'unlisted' | 'other' | null;
  /** A ride search: straight-line km from the search's point to where the driver works. */
  distance_km?: number | null;
  /** This listing's free start is used up and unpaid: the page is up, new bookings are refused. */
  bookings_paused?: boolean;
  /** Only the host sees this listing: not public yet (plan or documents pending). */
  not_live?: boolean;
  /**
   * The provider's public contact line, present on GET /api/listings/:id and null when no
   * provider row matches. This is what the whole product turns on: 1 Darjeeling introduces a
   * traveller to a provider and charges a fee for the introduction, so this number is the
   * deliverable. The list endpoint does not send it — only the detail one does.
   */
  provider_phone?: string | null;
  /** True when a number exists but is held back until a booking is confirmed. */
  provider_phone_locked?: boolean;
};

/** Backend booking lifecycle. Confirmation is driven by the payments flow. */
export type BookingStatusDTO =
  | 'pending_payment'
  /** The host has agreed to take it. Not confirmed — payment is still what confirms. */
  | 'accepted'
  | 'confirmed'
  | 'cancelled'
  | string;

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
  /** When the host accepted. Null on an instant booking, which no host ever saw. */
  accepted_at?: string | null;
  /**
   * A request waiting for its host (drivers, homestays and guides run by a real host). The guest
   * cannot confirm it - checkout answers 409 `awaiting_host` - until the host accepts.
   */
  awaiting_host?: boolean;
  /** Only present on GET /api/bookings/me. */
  listing?: ListingDTO | null;
  voucher_id?: string | null;
  applied_discount?: number | null;
  /** A driver booking's route. */
  route_name?: string | null;
  /** A guide booking: the services the traveller asked for. */
  services?: string[];
  /** Confirmed and the last day has gone by (India dates). */
  completed?: boolean;
  /** The traveller has reviewed this place (GET /api/bookings/me). */
  reviewed?: boolean;
  /* The server's detail fields (routes/bookings.ts detailFields) and figures, as the website reads them. */
  room_name?: string | null;
  pickup_place?: string | null;
  drop_place?: string | null;
  pickup_time?: string | null;
  days?: number | null;
  quoted_fare?: number | null;
  cancel_reason?: string | null;
  cancel_note?: string | null;
  cancelled_by?: string | null;
  declined?: boolean | null;
  /** The fixed total for a homestay or a quoted ride fare; null when the host settles it. */
  amount?: number | null;
};

/**
 * The auth routes answer with the user row straight out of Drizzle, whose keys are the schema's
 * property names — so this one type is camelCase while every other DTO here is snake_case. It
 * looks inconsistent because the backend is; mirroring it is the whole point of this file.
 */
export type UserDTO = {
  id: string;
  phone: string;
  name: string;
  role: string;
  email: string | null;
  language: string | null;
  avatar: string | null;
  createdAt: string;
  /** True once the ₹1 provider registration has settled. Exempts them from the pass. */
  providerPaid?: boolean;
  /** ISO expiry of the pass. null = never had one; a paid pass is for life (year 9999). */
  supportExpiresAt?: string | null;
  /** What the traveller picked on the vibe screen. Absent on a server that predates the column. */
  interests?: string[];
  /** The traveller profile (board: Profile Setup). Absent on a server that predates it. */
  whatsapp?: string | null;
  gender?: string | null;
  birthYear?: number | null;
  address?: string | null;
  pincode?: string | null;
  likedFoods?: string[];
  travellerType?: string | null;
  diet?: string | null;
};

/** GET /api/users/me/vouchers */
export type VoucherDTO = {
  id: string;
  discountPercentage: number;
  tier: number;
  createdAt: string;
};

/** One row of GET /api/notifications. */
export type NotificationDTO = {
  id: string;
  kind: string;
  title: string;
  body: string;
  /** The booking this is about, when it is about one. */
  ref_id: string | null;
  /** For a message from the team: the screen key or https address it opens. */
  link?: string | null;
  unread: boolean;
  created_at: string;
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

/**
 * Business types a user may onboard as themselves. `spot`, `event` and `biodiversity` are
 * admin-seeded and the onboarding route rejects them — this mirrors KYC_REQUIREMENTS.
 */
export type BusinessType = 'homestay' | 'driver' | 'guide' | 'shop' | 'cafe';

/** A provider's lifecycle. Only `active` can be paid out or take bookings. */
export type ProviderStatus = 'pending_payment' | 'active' | 'suspended' | string;

/** POST /api/providers/onboard and GET /api/providers/me → { provider } */
export type ProviderDTO = {
  id: string;
  user_id: string;
  business_name: string;
  business_type: string;
  description: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  contact_phone: string;
  price_from: number;
  images: string[];
  extras: Record<string, unknown>;
  status: ProviderStatus;
  kyc_status?: string;
  /** What a new host still has to fill in before their documents can go for approval. */
  profile_missing?: { key: string; label: string }[];
  created_at?: string;
  plan_expires_at?: string | null;
  plan_active?: boolean;
  /** Registered, but an admin has not yet verified the KYC documents: not public, no bookings. */
  approval_pending?: boolean;
  /** 'co_owner' when this person runs the business for its main owner. */
  access?: 'owner' | 'co_owner';
  /** The public page: aanganerp.in/<type>/<slug>. */
  slug?: string | null;
  page_path?: string | null;
  /** Member = paid plan live; verified = documents checked (blue tick). */
  badges?: { member: boolean; verified: boolean };
  /**
   * The free start (server lib/hostGrace.ts): bookings used, the limit, and whether new bookings
   * are paused until the host pays. Null once paid; absent on older servers.
   */
  grace?: { used: number; limit: number; paused: boolean } | null;
  /** The GST registration the plan is invoiced to (saved at the last plan payment); null when none. */
  gstin?: string | null;
  gst_legal_name?: string | null;
};

/**
 * One listing's yearly membership as GET /api/bookings/provider sends it (server
 * lib/listingPlan.ts). Prices are in paise. A shop lists free; spots and events have no plan.
 */
export type ListingPlanDTO =
  | { needed: false; free: boolean }
  | {
      needed: true;
      member: boolean;
      lapsed: boolean;
      on_free_start: boolean;
      grace: { used: number; limit: number; paused: boolean } | null;
      expires_at: string | null;
      member_no: string | null;
      price: { base: number; gst: number; total: number; platform_fee: number };
    };

/**
 * A traveller's own booking as GET /api/bookings/me returns it (website MyTrips / TripCard): the
 * booking, the room or ride and the cancelling details, and once confirmed the host's contact.
 */
export type MyBookingDTO = BookingDTO & {
  room_name?: string | null;
  pickup_place?: string | null;
  drop_place?: string | null;
  pickup_time?: string | null;
  days?: number | null;
  cancel_reason?: string | null;
  cancel_note?: string | null;
  cancelled_by?: string | null;
  cancel_late?: boolean | null;
  declined?: boolean;
  cancel_request?: { reason: string | null; note: string | null; requested_at: string; late: boolean } | null;
  cancel_request_kept?: boolean;
  /** Confirmed and still ahead: how to reach the host (numbers open only on a confirmed booking). */
  host_contact?: {
    phone: string | null;
    whatsapp: string | null;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
  } | null;
  /** The fixed total (homestays, quoted rides); null where the fare is agreed with the host. */
  amount?: number | null;
  amount_due?: number | null;
};

/** A booking as the provider sees it — with the guest's contact attached. */
export type ProviderBookingDTO = BookingDTO & {
  customer: { name: string; phone: string } | null;
  listing: Partial<ListingDTO> | null;
  /** What the booking is worth to the host, from the server (older servers omit it). */
  amount?: number;
  /** The room, the driver trip and the cancelling details (server detailFields). */
  room_name?: string | null;
  pickup_place?: string | null;
  drop_place?: string | null;
  /** "09:30" */
  pickup_time?: string | null;
  days?: number | null;
  cancel_reason?: string | null;
  cancel_note?: string | null;
  /** 'guest' | 'host' | 'admin' */
  cancelled_by?: string | null;
  cancel_late?: boolean | null;
  /** The host declined the request (a host cancel of a pending booking). */
  declined?: boolean;
  /** A guest's open request to cancel a confirmed booking, for the host to answer. */
  cancel_request?: { reason: string | null; note: string | null; requested_at: string; late: boolean } | null;
  /** The guest asked to cancel and the host kept the booking. */
  cancel_request_kept?: boolean;
  /** The host may say the guest never came (POST /bookings/:id/no-show). */
  no_show_open?: boolean;
};

/** GET /api/bookings/provider */
export type ProviderInboxDTO = {
  items: ProviderBookingDTO[];
  /** `pending` is what still needs the host; `accepted` is waiting on the guest to pay. */
  stats: {
    total: number;
    confirmed: number;
    pending: number;
    accepted: number;
    revenue: number;
  };
  listings: Partial<ListingDTO>[];
};

/** A KYC document as the provider sees their own. The file itself is never returned. */
export type KycDocDTO = {
  id: string;
  doc_type: string;
  status: string;
  rejection_reason: string | null;
  /** The stored file's type (image/jpeg, application/pdf, video/mp4…), for its thumbnail. */
  content_type?: string;
  uploaded_at: string;
  reviewed_at: string | null;
};

/**
 * One row of the onboarding checklist. `kind` is what makes it actionable: a 'kyc' row's `key`
 * IS the doc_type to upload, while a 'profile' row is fixed by editing the listing instead.
 */
export type ChecklistItemDTO = {
  key: string;
  label: string;
  kind: 'profile' | 'kyc';
  required: boolean;
  state: 'missing' | 'in_review' | 'done' | 'rejected';
  /** Present on a KYC row that is a video; absent for a photo or scan. */
  media?: 'video';
  /** Present on the location row when one listing's place still needs verifying (newer servers). */
  listing_id?: string;
  /** Present on the location row: how this kind of business proves where it is. */
  action?: 'maps_link' | 'live_capture';
};

/** GET /api/providers/me/profile — the onboarding checklist the website shows. */
export type ProviderProfileDTO = {
  provider_id: string;
  business_type: string;
  completion_percent: number;
  kyc_status: string;
  checklist: ChecklistItemDTO[];
  documents: KycDocDTO[];
  verification?: {
    status: 'not_ready' | 'submitted' | 'in_review' | 'changes_requested' | 'approved';
    /** Which document to upload again (its checklist label), when one was rejected. */
    action_document?: string | null;
    submitted_at: string | null;
    review_started_at: string | null;
    action_required: boolean;
    action_message: string | null;
    support_phone: string | null;
  };
};

/** A row from GET /api/reviews/listing/:listingId */
export type ReviewDTO = {
  id: string;
  listing_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  author_name: string | null;
  created_at: string;
  updated_at: string | null;
  /** Photo URLs attached to the review (up to MAX_REVIEW_PHOTOS). */
  photos?: string[] | null;
};

/** The aggregate that comes back alongside the rows. */
export type ReviewSummaryDTO = { count: number; average: number };

/** GET /api/weather?location= — camelCase, like the user row. */
export type WeatherDTO = {
  location: string;
  name: string;
  altitude: string;
  temp: number;
  condition: string;
  humidity: number;
  wind: string;
  /** How likely Kanchenjunga is to be visible: 'clear' | 'partial' | 'misty'. */
  kanchenjungaIndex: string;
  sunriseTime: string;
};

/** GET /api/routes/estimate?from=&to= */
export type RouteEstimateDTO = {
  from: string;
  to: string;
  distanceKm: number;
  durationHours: number;
  minFare: number;
  maxFare: number;
  hatchbackFare: number;
  suvFare: number;
  routeNote: string;
  terrainDifficulty: string;
  /** How many drivers are listed on the platform right now, not on this route. */
  driverCount: number;
};

/** PATCH /api/bookings/:id/cancel */
export type CancelResponse = {
  booking: BookingDTO;
  /** Whether a settled payment was actually returned. No amount is given. */
  refunded: boolean;
};

/**
 * Every error route returns `{ detail }`. A few also carry a machine-readable `code` — the one
 * that matters to this app is `support_required` on a 402, which the client keys on rather than
 * matching the prose.
 */
export type ErrorDTO = { detail: string; code?: string };
