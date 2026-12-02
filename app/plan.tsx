import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, ScrollView, Share, StyleSheet, View } from 'react-native';

import { type Ag, useAg, useAgStyles } from '@/ag';
import { getListing } from '@/api/endpoints';
import { isApiEnabled } from '@/api/client';
import {
  Body,
  Card,
  DateRangePicker,
  FilterPill,
  GuestPicker,
  PrimaryButton,
  Screen,
  ScreenHeader,
  SecondaryButton,
  Sheet,
  Slab,
  Touch,
  Txt,
  useToast,
} from '@/components';
import { INTERESTS } from '@/data/content';
import { defaultQuery, formatDateLong, inr, nightsBetween } from '@/data/search';
import { useListings } from '@/data/useListings';
import { useI18n } from '@/i18n';
import { openDirections } from '@/lib/contact';
import {
  buildCandidates,
  buildPlan,
  clock12,
  dayRouteUrl,
  pickDriver,
  planAsText,
  sightCount,
  type InterestId,
  type Pace,
  type PlanDay,
  type PlanInput,
  type PlanStop,
  type TripPlan,
} from '@/lib/tripPlanner';
import { useStore } from '@/state/store';
import { gutter, radius } from '@/theme';

type StayChoice = { id: string; title: string; lat: number | null; lng: number | null };

const PACES: { id: Pace; label: 'planPaceRelaxed' | 'planPaceBalanced' | 'planPacePacked'; hint: 'planPaceRelaxedHint' | 'planPaceBalancedHint' | 'planPacePackedHint' }[] = [
  { id: 'relaxed', label: 'planPaceRelaxed', hint: 'planPaceRelaxedHint' },
  { id: 'balanced', label: 'planPaceBalanced', hint: 'planPaceBalancedHint' },
  { id: 'packed', label: 'planPacePacked', hint: 'planPacePackedHint' },
];

const INTEREST_IDS = INTERESTS.map((i) => i.id) as InterestId[];

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * TRIP PLANNER — stay, dates, party and interests in; a day-by-day route out.
 *
 * Opened four ways: from the home banner (blank), from a listing or a confirmed booking (stay and
 * dates prefilled), and from My trips (`?id=` opens a saved itinerary). The itinerary itself is
 * built by `lib/tripPlanner`, a pure function; this screen only collects input and renders it.
 */
export default function PlanScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const params = useLocalSearchParams<{
    id?: string;
    stay?: string;
    in?: string;
    out?: string;
    adults?: string;
    children?: string;
  }>();
  const router = useRouter();
  const toast = useToast();
  const { t } = useI18n();
  const { state, savePlan, deletePlan } = useStore();

  const savedPlan = state.plans?.find((p) => p.id === one(params.id));
  const stayParam = one(params.stay);

  // The catalogue the planner draws on. Failures leave these empty and the gazetteer carries on.
  const { items: catalogue } = useListings('', { limit: 100 });
  const { items: drivers } = useListings('driver', { limit: 20 });
  const { items: homestays } = useListings('homestay', { limit: 20 });

  const candidates = useMemo(() => buildCandidates(catalogue), [catalogue]);
  const driver = useMemo(() => pickDriver(drivers), [drivers]);

  /* ── Form ─────────────────────────────────────────────────────────────── */

  const defaults = useMemo(() => defaultQuery(), []);
  const seed = savedPlan?.input;
  const [stay, setStay] = useState<StayChoice | null>(seed?.stay ?? null);
  const [checkIn, setCheckIn] = useState(seed?.checkIn ?? one(params.in) ?? defaults.checkIn);
  const [checkOut, setCheckOut] = useState(seed?.checkOut ?? one(params.out) ?? defaults.checkOut);
  const [adults, setAdults] = useState(seed?.adults ?? Math.max(1, Number(one(params.adults)) || 2));
  const [children, setChildren] = useState(seed?.children ?? Math.max(0, Number(one(params.children)) || 0));
  const [pace, setPace] = useState<Pace>(seed?.pace ?? 'balanced');
  const [interests, setInterests] = useState<InterestId[]>(
    seed?.interests ??
      (state.user.interests.filter((i): i is InterestId => INTEREST_IDS.includes(i as InterestId))),
  );
  const [open, setOpen] = useState<'dates' | 'guests' | null>(null);

  /* ── Result ───────────────────────────────────────────────────────────── */

  const [plan, setPlan] = useState<TripPlan | null>(savedPlan ?? null);
  /** True when what is on screen differs from what is saved. */
  const [dirty, setDirty] = useState(!savedPlan);
  const planId = useRef(savedPlan?.id ?? `plan-${Date.now()}`);
  const scrollRef = useRef<ScrollView>(null);

  // Resolve the stay passed in by a link. The homestay list is capped, so a stay that is not on it
  // is fetched on its own; an unreachable one just leaves the plan centred on town.
  useEffect(() => {
    if (!stayParam || stay) return;
    const fromList = homestays.find((h) => h.id === stayParam);
    if (fromList) {
      setStay({ id: fromList.id, title: fromList.title, lat: fromList.latitude, lng: fromList.longitude });
      return;
    }
    if (!isApiEnabled()) return;
    let cancelled = false;
    getListing(stayParam)
      .then((l) => {
        if (!cancelled) setStay({ id: l.id, title: l.title, lat: l.latitude, lng: l.longitude });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [stayParam, stay, homestays]);

  const generate = useCallback(
    (input: PlanInput) => {
      const next = buildPlan(input, candidates, driver, {
        id: planId.current,
        createdAt: savedPlan?.createdAt ?? Date.now(),
      });
      setPlan(next);
      setDirty(true);
      return next;
    },
    [candidates, driver, savedPlan?.createdAt],
  );

  const currentInput = (excluded: string[]): PlanInput => ({
    stay,
    checkIn,
    checkOut,
    adults,
    children,
    pace,
    interests,
    excluded,
    savedIds: state.savedIds,
  });

  const build = () => {
    generate(currentInput([]));
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const swap = (stopId: string) => {
    if (!plan) return;
    generate({ ...plan.input, excluded: [...plan.input.excluded, stopId] });
  };

  const save = () => {
    if (!plan) return;
    savePlan(plan);
    setDirty(false);
    toast.success(t('planSaveToast'));
  };

  const edit = () => {
    if (plan) {
      setStay(plan.input.stay);
      setCheckIn(plan.input.checkIn);
      setCheckOut(plan.input.checkOut);
    }
    setPlan(null);
  };

  const remove = () => {
    deletePlan(planId.current);
    router.canGoBack() ? router.back() : router.replace('/trips');
  };

  if (one(params.id) && !savedPlan && !plan) {
    return (
      <Screen>
        <ScreenHeader title={t('tripPlanTitle')} />
        <View style={styles.empty}>
          <Txt size={14} color={c.inkMuted} center>
            {t('planNotFound')}
          </Txt>
          <SecondaryButton
            label={t('planCtaButton')}
            onPress={() => router.replace('/plan' as never)}
            style={{ marginTop: 16, paddingHorizontal: 30 }}
          />
        </View>
      </Screen>
    );
  }

  /* ── Result view ──────────────────────────────────────────────────────── */

  if (plan) {
    const isSaved = !dirty && !!state.plans?.some((p) => p.id === plan.id);
    return (
      <Screen>
        <ScreenHeader title={t('tripPlanTitle')} />
        <Body ref={scrollRef} bottomPad={30} contentContainerStyle={{ gap: 14, paddingTop: 6 }}>
          <View>
            <Txt font="displayBlack" size={24} style={{ letterSpacing: -0.5 }}>
              {plan.title}
            </Txt>
            <Txt size={12.5} color={c.inkMuted} style={{ marginTop: 4 }}>
              {formatDateLong(plan.input.checkIn)} – {formatDateLong(plan.input.checkOut)} ·{' '}
              {t('planSummary', {
                days: plan.days.length,
                sights: sightCount(plan),
                pace: t(PACES.find((p) => p.id === plan.input.pace)?.label ?? 'planPaceBalanced').toLowerCase(),
              })}
            </Txt>
          </View>

          <Card style={styles.note}>
            <Slab size={9.5}>{t('planSeasonTitle')}</Slab>
            <Txt size={12.5} lineHeight={19} color={c.ink7} style={{ marginTop: 5 }}>
              {plan.seasonTip}
            </Txt>
          </Card>

          <TransportCard plan={plan} />

          {plan.days.map((day) => (
            <DayCard key={day.index} plan={plan} day={day} onSwap={swap} />
          ))}

          <Txt size={11.5} color={c.inkFaint} center>
            {t('planApprox')}
          </Txt>

          <View style={{ gap: 10 }}>
            <PrimaryButton
              label={isSaved ? t('planSaved') : t('planSave')}
              onPress={save}
              disabled={isSaved}
              haptic="success"
            />
            <View style={styles.row2}>
              <SecondaryButton
                label={t('planEdit')}
                onPress={edit}
                style={{ flex: 1 }}
              />
              <SecondaryButton
                label={t('planShare')}
                onPress={() => void Share.share({ title: plan.title, message: planAsText(plan) })}
                style={{ flex: 1 }}
              />
            </View>
            {state.plans?.some((p) => p.id === plan.id) ? (
              <Touch accessibilityRole="button" accessibilityLabel={t('planDelete')} onPress={remove} style={{ paddingVertical: 8 }}>
                <Txt font="bodySemi" size={12.5} color={c.fail} center>
                  {t('planDelete')}
                </Txt>
              </Touch>
            ) : null}
          </View>
        </Body>
      </Screen>
    );
  }

  /* ── Form view ────────────────────────────────────────────────────────── */

  const nights = nightsBetween(checkIn, checkOut);
  const partyText = `${adults} adult${adults > 1 ? 's' : ''}${children ? ` · ${children} child${children > 1 ? 'ren' : ''}` : ''}`;

  return (
    <Screen>
      <ScreenHeader title={t('tripPlanTitle')} />
      <Body bottomPad={30} contentContainerStyle={{ gap: 18, paddingTop: 6 }}>
        <Txt size={13} lineHeight={20} color={c.ink7}>
          {t('planCtaBody')}
        </Txt>

        <View>
          <Slab style={styles.label}>{t('planStayLabel')}</Slab>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
            <FilterPill label={t('planStayNone')} active={!stay} onPress={() => setStay(null)} />
            {stay && !homestays.some((h) => h.id === stay.id) ? (
              <FilterPill label={stay.title} active onPress={() => {}} />
            ) : null}
            {homestays.map((h) => (
              <FilterPill
                key={h.id}
                label={h.title}
                active={stay?.id === h.id}
                onPress={() => setStay({ id: h.id, title: h.title, lat: h.latitude, lng: h.longitude })}
              />
            ))}
          </ScrollView>
        </View>

        <View style={styles.row2}>
          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('planDatesLabel')}
            onPress={() => setOpen('dates')}
            style={[styles.field, { flex: 1.3 }]}
          >
            <Slab size={9.5}>{t('planDatesLabel')}</Slab>
            <Txt font="bodyBold" size={13.5} numberOfLines={1} style={{ marginTop: 3 }}>
              {formatDateLong(checkIn)} – {formatDateLong(checkOut)}
            </Txt>
            <Txt size={11} color={c.inkFaint}>
              {nights} {nights === 1 ? t('night') : t('nights')}
            </Txt>
          </Touch>
          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('planPartyLabel')}
            onPress={() => setOpen('guests')}
            style={[styles.field, { flex: 1 }]}
          >
            <Slab size={9.5}>{t('planPartyLabel')}</Slab>
            <Txt font="bodyBold" size={13.5} numberOfLines={2} style={{ marginTop: 3 }}>
              {partyText}
            </Txt>
          </Touch>
        </View>

        <View>
          <Slab style={styles.label}>{t('planPaceLabel')}</Slab>
          <View style={styles.row2}>
            {PACES.map((p) => (
              <Touch
                key={p.id}
                accessibilityRole="button"
                accessibilityState={{ selected: pace === p.id }}
                onPress={() => setPace(p.id)}
                style={[styles.pace, pace === p.id && styles.paceOn]}
              >
                <Txt font="bodyBold" size={13} color={pace === p.id ? c.onR : c.inkStrong} center>
                  {t(p.label)}
                </Txt>
                <Txt size={10.5} color={pace === p.id ? 'rgba(255,255,255,0.78)' : c.inkFaint} center>
                  {t(p.hint)}
                </Txt>
              </Touch>
            ))}
          </View>
        </View>

        <View>
          <Slab style={styles.label}>{t('planInterestsLabel')}</Slab>
          <View style={styles.wrap}>
            {INTERESTS.map((i) => (
              <FilterPill
                key={i.id}
                label={`${i.emoji} ${i.title}`}
                active={interests.includes(i.id as InterestId)}
                activeBackground={c.r}
                onPress={() =>
                  setInterests((cur) =>
                    cur.includes(i.id as InterestId)
                      ? cur.filter((x) => x !== i.id)
                      : [...cur, i.id as InterestId],
                  )
                }
              />
            ))}
          </View>
        </View>

        <PrimaryButton label={t('planBuild')} onPress={build} haptic="medium" />
      </Body>

      <Sheet
        visible={open === 'dates'}
        onClose={() => setOpen(null)}
        title={t('planDatesLabel')}
        footer={<PrimaryButton label="Done" onPress={() => setOpen(null)} />}
      >
        <DateRangePicker
          checkIn={checkIn}
          checkOut={checkOut}
          onChange={(next) => {
            setCheckIn(next.checkIn);
            setCheckOut(next.checkOut);
          }}
        />
      </Sheet>
      <Sheet
        visible={open === 'guests'}
        onClose={() => setOpen(null)}
        title={t('planPartyLabel')}
        footer={<PrimaryButton label="Done" onPress={() => setOpen(null)} />}
      >
        <GuestPicker
          hideRooms
          value={{ adults, children, rooms: 1 }}
          onChange={(next) => {
            setAdults(next.adults);
            setChildren(next.children);
          }}
        />
      </Sheet>
    </Screen>
  );
}

/* ── Pieces ───────────────────────────────────────────────────────────────── */

function TransportCard({ plan }: { plan: TripPlan }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const { t } = useI18n();
  const km = Math.round(plan.days.reduce((n, d) => n + d.cabKm, 0));

  return (
    <Card style={styles.note}>
      <Slab size={9.5}>{t('planTransportTitle')}</Slab>
      <Txt size={12.5} lineHeight={19} color={c.ink7} style={{ marginTop: 5 }}>
        {plan.cabDays === 0
          ? t('planTransportNone')
          : t('planTransportBody', { days: plan.cabDays, total: plan.days.length, km })}
      </Txt>

      {plan.cabDays > 0 ? (
        <>
          <View style={styles.driverRow}>
            <View style={{ flex: 1 }}>
              <Txt size={11} color={c.inkFaint}>
                {plan.driver ? t('planDriverSuggested') : t('planEstimate')}
              </Txt>
              <Txt font="bodyBold" size={14} numberOfLines={1}>
                {plan.driver ? plan.driver.name : t('planDriverNone')}
              </Txt>
              {plan.driver?.rating ? (
                <Txt size={11.5} color={c.inkMuted}>
                  ★ {plan.driver.rating.toFixed(1)}
                  {plan.driver.dayRate ? ` · ${inr(plan.driver.dayRate)}/day` : ''}
                </Txt>
              ) : null}
            </View>
            <SecondaryButton
              label={plan.driver ? t('planViewDetails') : t('planDriverBrowse')}
              onPress={() =>
                router.push((plan.driver ? `/listing/${plan.driver.listingId}` : '/category/driver') as never)
              }
              style={{ paddingHorizontal: 14 }}
            />
          </View>
          <Txt size={12.5} font="bodySemi" style={{ marginTop: 10 }}>
            {t('planEstimate')}: {inr(plan.cabEstimate)}
          </Txt>
          <Txt size={11} color={c.inkFaint} style={{ marginTop: 2 }}>
            {t('planEstimateNote')}
          </Txt>
        </>
      ) : null}
    </Card>
  );
}

function DayCard({
  plan,
  day,
  onSwap,
}: {
  plan: TripPlan;
  day: PlanDay;
  onSwap: (stopId: string) => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const route = dayRouteUrl(plan, day);

  return (
    <Card style={styles.day}>
      <View style={styles.dayHead}>
        <View style={{ flex: 1 }}>
          <Txt font="displayBold" size={16}>
            {day.title}
          </Txt>
          <Txt size={11.5} color={c.inkMuted}>
            {formatDateLong(day.date)}
          </Txt>
        </View>
        <View style={[styles.tag, day.needsCab ? styles.tagCab : styles.tagWalk]}>
          <Txt font="bodySemi" size={10.5} color={day.needsCab ? c.fail : c.r}>
            {day.needsCab ? `${t('planCabNeeded')} · ${Math.round(day.cabKm)} km` : t('planWalkable')}
          </Txt>
        </View>
      </View>

      {day.stops.length === 0 ? (
        <Txt size={12.5} color={c.inkFaint} style={{ paddingVertical: 10 }}>
          {t('planEmptyDay')}
        </Txt>
      ) : (
        day.stops.map((stop, i) => (
          <StopRow key={stop.id} stop={stop} last={i === day.stops.length - 1} onSwap={onSwap} />
        ))
      )}

      {route ? (
        <Touch
          accessibilityRole="button"
          accessibilityLabel={t('planDayRoute')}
          onPress={() => void Linking.openURL(route).catch(() => {})}
          style={styles.routeBtn}
        >
          <Txt font="bodyBold" size={12.5} color={c.r} center>
            🧭 {t('planDayRoute')}
          </Txt>
        </Touch>
      ) : null}
    </Card>
  );
}

function StopRow({
  stop,
  last,
  onSwap,
}: {
  stop: PlanStop;
  last: boolean;
  onSwap: (stopId: string) => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const { t } = useI18n();

  return (
    <View style={styles.stop}>
      <View style={styles.timeCol}>
        <Txt font="bodyBold" size={11.5} color={c.r}>
          {clock12(stop.start)}
        </Txt>
      </View>
      <View style={styles.rail}>
        <View style={[styles.dot, stop.meal && styles.dotMeal]} />
        {!last ? <View style={styles.line} /> : null}
      </View>
      <View style={[styles.stopBody, !last && { paddingBottom: 16 }]}>
        <Txt font="bodyBold" size={14}>
          {stop.name}
        </Txt>
        <Txt size={11.5} color={c.inkMuted}>
          {stop.meal ? `${t('planMealTag')} · ` : ''}
          {stop.area} · {stop.durationMin} min
        </Txt>
        {stop.note ? (
          <Txt size={12} lineHeight={18} color={c.ink7} style={{ marginTop: 4 }}>
            {stop.note}
          </Txt>
        ) : null}
        <Txt size={11} color={c.inkFaint} style={{ marginTop: 5 }}>
          {stop.legMode === 'walk' ? '🚶' : '🚕'} {stop.legKm} km · ~{stop.legMin} min{' '}
          {stop.legMode === 'walk' ? t('planWalk') : t('planCab')}
        </Txt>
        <View style={styles.stopActions}>
          <Touch
            accessibilityRole="button"
            accessibilityLabel={`${t('planDirections')}: ${stop.name}`}
            onPress={() =>
              void openDirections(
                { latitude: stop.lat, longitude: stop.lng, label: `${stop.name}, Darjeeling` },
                { unavailable: t('contactUnavailable'), failed: t('contactFailed') },
              )
            }
          >
            <Txt font="bodyBold" size={11.5} color={c.r}>
              {t('planDirections')}
            </Txt>
          </Touch>
          {stop.listingId ? (
            <Touch
              accessibilityRole="button"
              accessibilityLabel={`${t('planViewDetails')}: ${stop.name}`}
              onPress={() => router.push(`/listing/${stop.listingId}` as never)}
            >
              <Txt font="bodyBold" size={11.5} color={c.r}>
                {t('planViewDetails')}
              </Txt>
            </Touch>
          ) : null}
          <Touch
            accessibilityRole="button"
            accessibilityLabel={`${t('planSwap')}: ${stop.name}`}
            onPress={() => onSwap(stop.id)}
          >
            <Txt font="bodySemi" size={11.5} color={c.inkMuted}>
              {t('planSwap')}
            </Txt>
          </Touch>
        </View>
      </View>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: gutter },
  label: { marginBottom: 8 },
  pills: { gap: 8, paddingRight: gutter },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row2: { flexDirection: 'row', gap: 10 },
  field: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.card,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  pace: {
    flex: 1,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.card,
    paddingVertical: 12,
    paddingHorizontal: 6,
    gap: 2,
  },
  paceOn: { backgroundColor: c.r, borderColor: c.r },
  note: { paddingHorizontal: 16, paddingVertical: 14 },
  driverRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  day: { paddingHorizontal: 16, paddingVertical: 14 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  tag: { borderRadius: radius.chip, paddingHorizontal: 10, paddingVertical: 5 },
  tagCab: { backgroundColor: c.failBg },
  tagWalk: { backgroundColor: c.soft },
  stop: { flexDirection: 'row', gap: 10 },
  timeCol: { width: 62, paddingTop: 2 },
  rail: { alignItems: 'center', width: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.r, marginTop: 4 },
  // Meals were the gold dot; amber is the nearest theme colour that still reads as a dot.
  dotMeal: { backgroundColor: c.pending },
  line: { flex: 1, width: 2, backgroundColor: c.hairline, marginTop: 3 },
  stopBody: { flex: 1, minWidth: 0 },
  stopActions: { flexDirection: 'row', gap: 16, marginTop: 8 },
  routeBtn: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: c.hairline,
    paddingTop: 12,
  },
});
