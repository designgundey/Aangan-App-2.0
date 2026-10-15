import type { ListingDTO } from '@/api/types';

import {
  buildCandidates,
  buildPlan,
  dayRouteUrl,
  FALLBACK_CAB_DAY,
  haversineKm,
  pickDriver,
  seasonTip,
  sightCount,
  tripDayCount,
  type PlanInput,
} from '../tripPlanner';

const base: PlanInput = {
  stay: { id: 's1', title: 'Norbu Homestay', lat: 27.0424, lng: 88.2635 },
  checkIn: '2026-11-10',
  checkOut: '2026-11-13',
  adults: 2,
  children: 0,
  pace: 'balanced',
  interests: ['photo', 'culture'],
  excluded: [],
  savedIds: [],
};

const meta = { id: 'plan-1', createdAt: 0 };
const candidates = buildCandidates([]);

const listing = (over: Partial<ListingDTO>): ListingDTO => ({
  id: 'x',
  title: 'X',
  type: 'spot',
  description: '',
  location: 'Darjeeling',
  latitude: null,
  longitude: null,
  price: 0,
  image: '',
  tags: [],
  provider_id: 'p',
  extras: {},
  created_at: '',
  rating: 0,
  review_count: 0,
  provider_verified: false,
  ...over,
});

describe('geometry', () => {
  it('measures a known distance', () => {
    // Chowrasta to Tiger Hill is roughly 11 km as the crow flies.
    const km = haversineKm({ lat: 27.0424, lng: 88.2635 }, { lat: 26.9873, lng: 88.2838 });
    expect(km).toBeGreaterThan(5);
    expect(km).toBeLessThan(10);
  });
});

describe('tripDayCount', () => {
  it('is nights + 1, clamped to a week', () => {
    expect(tripDayCount('2026-11-10', '2026-11-13')).toBe(4);
    expect(tripDayCount('2026-11-10', '2026-11-11')).toBe(2);
    expect(tripDayCount('2026-11-10', '2026-12-30')).toBe(7);
    expect(tripDayCount('2026-11-10', '2026-11-10')).toBe(1);
  });
});

describe('buildPlan', () => {
  it('is deterministic', () => {
    const a = buildPlan(base, candidates, null, meta);
    const b = buildPlan(base, candidates, null, meta);
    expect(a).toEqual(b);
  });

  it('plans one day per calendar day, dated from check-in', () => {
    const plan = buildPlan(base, candidates, null, meta);
    expect(plan.days.map((d) => d.date)).toEqual([
      '2026-11-10',
      '2026-11-11',
      '2026-11-12',
      '2026-11-13',
    ]);
  });

  it('never repeats a place across days', () => {
    const plan = buildPlan(base, candidates, null, meta);
    const ids = plan.days.flatMap((d) => d.stops.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps each day in clock order with no overlaps', () => {
    const plan = buildPlan(base, candidates, null, meta);
    for (const day of plan.days) {
      let end = -1;
      for (const s of day.stops) {
        const [h, m] = s.start.split(':').map(Number);
        const start = h * 60 + m;
        expect(start).toBeGreaterThanOrEqual(end);
        end = start + s.durationMin;
      }
    }
  });

  it('puts the sunrise stop on the first full day, not the arrival day', () => {
    const plan = buildPlan(base, candidates, null, meta);
    expect(plan.days[0].stops.some((s) => s.slot === 'sunrise')).toBe(false);
    expect(plan.days[1].stops[0].slot).toBe('sunrise');
  });

  it('holds a lighter arrival day and a lighter departure day', () => {
    const plan = buildPlan(base, candidates, null, meta);
    const sights = (i: number) => plan.days[i].stops.filter((s) => !s.meal).length;
    expect(sights(0)).toBeLessThanOrEqual(sights(1));
    expect(sights(plan.days.length - 1)).toBeLessThanOrEqual(sights(1));
  });

  it('plans more per day at a packed pace than a relaxed one', () => {
    const relaxed = buildPlan({ ...base, pace: 'relaxed' }, candidates, null, meta);
    const packed = buildPlan({ ...base, pace: 'packed' }, candidates, null, meta);
    expect(sightCount(packed)).toBeGreaterThan(sightCount(relaxed));
  });

  it('favours the traveller’s interests', () => {
    const food = buildPlan({ ...base, interests: ['food'] }, candidates, null, meta);
    const meals = food.days.flatMap((d) => d.stops).filter((s) => s.meal);
    expect(meals.length).toBeGreaterThan(0);
  });

  it('honours swapped-out places', () => {
    const first = buildPlan(base, candidates, null, meta);
    const dropped = first.days[1].stops[0].id;
    const second = buildPlan({ ...base, excluded: [dropped] }, candidates, null, meta);
    const ids = second.days.flatMap((d) => d.stops.map((s) => s.id));
    expect(ids).not.toContain(dropped);
  });

  it('skips the pre-dawn start for a relaxed trip with young children', () => {
    const plan = buildPlan(
      { ...base, pace: 'relaxed', children: 2, interests: ['photo'] },
      candidates,
      null,
      meta,
    );
    const slots = plan.days.flatMap((d) => d.stops.map((s) => s.slot));
    expect(slots).not.toContain('sunrise');
  });

  it('works for a one-day trip and with no stay pin', () => {
    const plan = buildPlan(
      { ...base, stay: null, checkIn: '2026-11-10', checkOut: '2026-11-10' },
      candidates,
      null,
      meta,
    );
    expect(plan.days).toHaveLength(1);
    expect(plan.days[0].stops.length).toBeGreaterThan(0);
    expect(plan.base.name).toMatch(/Darjeeling/);
  });

  it('walks short legs and drives long ones', () => {
    const plan = buildPlan(base, candidates, null, meta);
    for (const stop of plan.days.flatMap((d) => d.stops)) {
      if (stop.legMode === 'walk') expect(stop.legKm).toBeLessThanOrEqual(0.8);
      else expect(stop.legKm).toBeGreaterThan(0.8);
    }
  });

  it('prices cab days from the driver’s rate, else the fallback', () => {
    const driver = { listingId: 'd1', name: 'Suraj', dayRate: 3000, rating: 4.8 };
    const withDriver = buildPlan(base, candidates, driver, meta);
    const without = buildPlan(base, candidates, null, meta);
    expect(withDriver.cabDays).toBe(without.cabDays);
    expect(withDriver.cabEstimate).toBe(withDriver.cabDays * 3000);
    expect(without.cabEstimate).toBe(without.cabDays * FALLBACK_CAB_DAY);
  });
});

describe('buildCandidates', () => {
  it('attaches a live listing to the gazetteer sight it names', () => {
    const merged = buildCandidates([
      listing({ id: 'live-1', title: 'Tiger Hill Sunrise Point', rating: 4.9, review_count: 40 }),
    ]);
    const tiger = merged.find((c) => c.id === 'g-tiger-hill');
    expect(tiger?.listingId).toBe('live-1');
    expect(tiger?.rating).toBe(4.9);
    // No duplicate entry for the same place.
    expect(merged.filter((c) => /tiger hill/i.test(c.name))).toHaveLength(1);
  });

  it('adds an unknown listing only when it has a map pin', () => {
    const pinned = listing({ id: 'a', title: 'Hidden Falls', latitude: 27.03, longitude: 88.25 });
    const unpinned = listing({ id: 'b', title: 'Mystery Place' });
    const merged = buildCandidates([pinned, unpinned]);
    expect(merged.some((c) => c.listingId === 'a')).toBe(true);
    expect(merged.some((c) => c.listingId === 'b')).toBe(false);
  });

  it('ignores homestays and drivers as things to visit', () => {
    const merged = buildCandidates([
      listing({ id: 'h', type: 'homestay', latitude: 27.03, longitude: 88.25 }),
      listing({ id: 'd', type: 'driver', latitude: 27.03, longitude: 88.25 }),
    ]);
    expect(merged.some((c) => c.listingId === 'h' || c.listingId === 'd')).toBe(false);
  });
});

describe('pickDriver', () => {
  it('prefers verified, then better rated', () => {
    const picked = pickDriver([
      listing({ id: 'a', type: 'driver', title: 'A', rating: 4.9, provider_verified: false }),
      listing({ id: 'b', type: 'driver', title: 'B', rating: 4.5, provider_verified: true }),
    ]);
    expect(picked?.listingId).toBe('b');
  });

  it('returns null when none are listed', () => {
    expect(pickDriver([])).toBeNull();
  });
});

describe('helpers', () => {
  it('builds a maps route through the day’s stops', () => {
    const plan = buildPlan(base, candidates, null, meta);
    const url = dayRouteUrl(plan, plan.days[1]);
    expect(url).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\//);
    expect(url).toContain('origin=');
    expect(url).toContain('destination=');
  });

  it('gives a season tip for every month', () => {
    for (let m = 1; m <= 12; m += 1) {
      expect(seasonTip(`2026-${`${m}`.padStart(2, '0')}-10`).length).toBeGreaterThan(10);
    }
    expect(seasonTip('2026-12-10')).toMatch(/Winter/);
    expect(seasonTip('2026-07-10')).toMatch(/Monsoon/);
  });
});
