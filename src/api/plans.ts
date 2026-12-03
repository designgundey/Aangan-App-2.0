import { api, ApiError } from './client';

/**
 * Trip plans: a traveller's route, posted in the Feed for others to ask to join. The same calls and
 * arithmetic as the website's frontend/src/lib/plans.ts; the limits mirror backend/src/routes/plans.ts.
 */
export const MAX_STOPS = 12;
export const MAX_NIGHTS = 30;
export const MAX_SEATS = 20;
export const MAX_TITLE_LEN = 120;

export type JoinStatus = 'pending' | 'accepted' | 'declined';
export type PlanPerson = { id: string; name: string; avatar: string | null };
export type PlanListing = { id: string; title: string; type: string; location: string; price: number; image: string };

export interface TripPlan {
  id: string;
  title: string;
  cover: string | null;
  stops: { place: string; note?: string }[];
  days: { day: number; text: string }[];
  start_date: string | null;
  nights: number;
  seats: number;
  cost_per_person: number | null;
  notes: string;
  visibility: 'public' | 'private';
  created_at: string;
  updated_at: string | null;
  organiser: PlanPerson;
  stay: PlanListing | null;
  driver: PlanListing | null;
  joined_count: number;
  seats_left: number;
  full: boolean;
  /** The organiser first, then accepted members (up to five). */
  members: PlanPerson[];
  viewer: { is_organiser: boolean; saved: boolean; join_status: JoinStatus | null } | null;
  /** Organiser (and team) only. */
  hidden?: boolean;
  pending_count?: number;
  requests?: { user: PlanPerson; status: JoinStatus; created_at: string }[];
}

export interface PlanInput {
  title: string;
  stops: { place: string; note?: string }[];
  days?: { day: number; text: string }[];
  start_date?: string | null;
  nights: number;
  seats: number;
  cost_per_person?: number | null;
  stay_listing_id?: string | null;
  driver_listing_id?: string | null;
  notes?: string;
  cover?: string | null;
  visibility?: 'public' | 'private';
}

const enc = encodeURIComponent;

/** The Feed's plans, newest first. Sent with the session when there is one, for `viewer`. */
export async function fetchPlans(opts: { before?: string | null; limit?: number } = {}) {
  const qs = new URLSearchParams();
  if (opts.before) qs.set('before', opts.before);
  if (opts.limit) qs.set('limit', String(opts.limit));
  const suffix = qs.toString() ? `?${qs}` : '';
  const data = await api.get<{ plans?: TripPlan[]; next_before?: string | null }>(`/api/plans${suffix}`, { auth: true });
  return { plans: data.plans || [], nextBefore: data.next_before || null };
}

export async function fetchPlan(id: string): Promise<TripPlan> {
  const data = await api.get<{ plan: TripPlan }>(`/api/plans/${enc(id)}`, { auth: true });
  return data.plan;
}

export async function fetchMyPlans(): Promise<{ mine: TripPlan[]; joined: TripPlan[]; saved: TripPlan[] }> {
  const data = await api.get<{ mine?: TripPlan[]; joined?: TripPlan[]; saved?: TripPlan[] }>('/api/plans/me', { auth: true });
  return { mine: data.mine || [], joined: data.joined || [], saved: data.saved || [] };
}

/** Whether this person may put a plan in the Feed: the aangan pass, or a business with the Verified tick. */
export async function fetchPlanRights(): Promise<{ can_post: boolean; pass_active: boolean; verified_business: boolean }> {
  return api.get('/api/plans/rights', { auth: true });
}

export async function createPlan(input: PlanInput): Promise<TripPlan> {
  const data = await api.post<{ plan: TripPlan }>('/api/plans', input, { auth: true });
  return data.plan;
}

export async function updatePlan(id: string, input: Partial<PlanInput>): Promise<TripPlan> {
  const data = await api.patch<{ plan: TripPlan }>(`/api/plans/${enc(id)}`, input, { auth: true });
  return data.plan;
}

export async function deletePlan(id: string): Promise<void> {
  await api.delete(`/api/plans/${enc(id)}`, { auth: true });
}

export async function askToJoin(id: string): Promise<TripPlan> {
  const data = await api.post<{ plan: TripPlan }>(`/api/plans/${enc(id)}/join`, undefined, { auth: true });
  return data.plan;
}

export async function leavePlan(id: string): Promise<TripPlan | null> {
  const data = await api.delete<{ plan?: TripPlan | null }>(`/api/plans/${enc(id)}/join`, { auth: true });
  return data?.plan ?? null;
}

export async function answerRequest(id: string, userId: string, action: 'accept' | 'decline'): Promise<TripPlan> {
  const data = await api.post<{ plan: TripPlan }>(`/api/plans/${enc(id)}/members/${enc(userId)}/${action}`, undefined, { auth: true });
  return data.plan;
}

export async function setPlanSaved(id: string, saved: boolean): Promise<void> {
  if (saved) await api.post(`/api/plans/${enc(id)}/save`, undefined, { auth: true });
  else await api.delete(`/api/plans/${enc(id)}/save`, { auth: true });
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseDay(iso: string | null): Date | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "12 Dec", as the cards write it (the website's en-IN date). */
export function planDate(iso: string | null): string {
  if (!iso) return '';
  const d = parseDay(iso);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : iso;
}

/** "Sat, 12 Dec" for day n (0-based) of a trip starting on iso. */
export function dayDate(iso: string | null, n: number): string {
  const d = parseDay(iso);
  if (!d) return '';
  d.setDate(d.getDate() + n);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** A whole-rupee amount with Indian grouping: 12500 → "₹12,500". */
export function rupees(n: number | null | undefined): string {
  const v = String(Math.max(0, Math.round(n || 0)));
  const last3 = v.slice(-3);
  const rest = v.slice(0, -3);
  return `₹${rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}` : last3}`;
}

/** The server's own words for a refused action, or the fallback. */
export const apiError = (e: unknown, fallback: string): string =>
  e instanceof ApiError && e.status > 0 && e.message ? e.message : fallback;

/** The server refused to post because this person is not verified (no pass, no Verified tick). */
export const isNotVerified = (e: unknown) => e instanceof ApiError && e.code === 'not_verified';

// ---------- the planner's arithmetic (prototype plans.js tpDays / tpSync / planCost) ----------

export type PlanDay = { place: string; text: string };
export type CostKey = 'stay' | 'car' | 'guide' | 'spots';
export type PlanDraftCosts = {
  nights: number;
  seats: number;
  stay: PlanListing | null;
  driver: PlanListing | null;
  /** Numbers the organiser typed over the estimate; '' or missing means use the estimate. */
  adj: Partial<Record<CostKey, string>>;
  extra: { name: string; amt: string }[];
};

/** One entry per day of the trip (nights + 1), each starting where the day before ended. */
export function fitDays(days: PlanDay[], nights: number): PlanDay[] {
  const n = Math.max(1, nights) + 1;
  const out = days.slice(0, n);
  while (out.length < n) out.push({ place: out.length ? out[out.length - 1].place : '', text: '' });
  return out;
}

/** The route: each place once, in the order the days reach it. */
export const stopsOf = (days: PlanDay[]) => [...new Set(days.map((d) => d.place).filter(Boolean))];

/** Estimate from listed prices: the stay per night, the car per day shared by the seats; typed numbers win. */
export function planCosts(d: PlanDraftCosts) {
  const seats = Math.max(1, d.seats);
  const auto: Record<CostKey, number> = {
    stay: d.stay ? (d.stay.price || 0) * d.nights : 0,
    car: d.driver ? Math.round(((d.driver.price || 0) * (d.nights + 1)) / seats) : 0,
    guide: 0,
    spots: 0,
  };
  const val = { ...auto };
  (Object.keys(val) as CostKey[]).forEach((k) => {
    const a = d.adj[k];
    if (a != null && a !== '') val[k] = Math.max(0, Math.round(Number(a) || 0));
  });
  const extra = d.extra.reduce((t, e) => t + Math.max(0, Math.round(Number(e.amt) || 0)), 0);
  return { auto, val, total: val.stay + val.car + val.guide + val.spots + extra };
}

/** The towns the place picker lists first (the website's onboarding HUBS, in the prototype's order). */
export const PLAN_TOWNS = [
  'Darjeeling', 'Ghum', 'Kurseong', 'Kalimpong', 'Mirik', 'Sukhia Pokhri', 'Simana', 'Lepchajagat',
  'Sikkim', 'Siliguri', 'Bagdogra', 'Sittong', 'Lamahatta', 'Takdah',
];
