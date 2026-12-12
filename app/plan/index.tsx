import type { ScrollViewInstance } from 'react-native';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import {
  AgSheet,
  AgText,
  Box,
  Button,
  FieldError,
  FONT,
  Icon,
  IconButton,
  Press,
  StepProgress,
  TextArea,
  TextField,
  useAg,
  useAgStyles,
  type Ag,
} from '@/ag';
import { isApiEnabled } from '@/api/client';
import { geocodeSearch, listListings, uploadListingImage } from '@/api/endpoints';
import {
  apiError,
  createPlan,
  dayDate,
  fetchPlanRights,
  fitDays,
  isNotVerified,
  MAX_NIGHTS,
  MAX_SEATS,
  MAX_STOPS,
  MAX_TITLE_LEN,
  PLAN_TOWNS,
  planCosts,
  planDate,
  rupees,
  stopsOf,
  type CostKey,
  type PlanDay,
  type PlanDraftCosts,
  type PlanListing,
  type TripPlan,
} from '@/api/plans';
import { Body, Screen, ScreenHeader } from '@/components';
import { PlanCard } from '@/components/plans/PlanCard';
import { VerifyToPost } from '@/components/plans/VerifyToPost';
import { useI18n } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { pickImage, PickCancelled } from '@/media/pick';
import { useStore } from '@/state/store';

type Draft = PlanDraftCosts & { title: string; cover: string; date: string; days: PlanDay[]; notes: string };

const STEPS = 4;
const fresh = (): Draft => ({
  title: '', cover: '', date: '', nights: 2, days: [], seats: 4, stay: null, driver: null, adj: {}, extra: [], notes: '',
});

/**
 * A signed-out visitor fills the whole planner and is asked to log in only at Post (website: kept
 * in sessionStorage). Here it is kept for the app's session, so a trip to the login or pass screen
 * and back opens the planner where they left it.
 */
let keptDraft: { d: Draft; i: number } | null = null;
const keepDraft = (d: Draft, i: number) => { keptDraft = { d, i }; };

type Opt = { label: string; sub: string };

/** Where are you this day: the hill towns, then spots on aangan, then the map search for villages. */
function PlacePicker({ onPick }: { onPick: (place: string) => void }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const [spots, setSpots] = useState<Opt[]>([]);
  const [found, setFound] = useState<Opt[]>([]);
  const [looking, setLooking] = useState(false);

  useEffect(() => {
    const s = q.trim();
    setLooking(true);
    let live = true;
    const id = setTimeout(async () => {
      try {
        const items = await listListings({ type: 'spot', q: s || undefined, limit: 30 });
        if (live) setSpots(items.map((x) => ({ label: x.title, sub: x.location })));
      } catch { if (live) setSpots([]); }
      if (s.length >= 3) {
        try {
          const results = await geocodeSearch(s);
          if (live) setFound(results.slice(0, 6).map((r) => {
            const parts = String(r.display_name).split(',').map((x) => x.trim());
            return { label: parts[0], sub: parts.slice(1, 3).join(', ') };
          }));
        } catch { if (live) setFound([]); }
      } else if (live) setFound([]);
      if (live) setLooking(false);
    }, 300);
    return () => { live = false; clearTimeout(id); };
  }, [q]);

  const needle = q.trim().toLowerCase();
  const towns: Opt[] = PLAN_TOWNS.map((name) => ({ label: name, sub: t('plTown') })).filter((o) => !needle || o.label.toLowerCase().includes(needle));
  const seen = new Set<string>();
  const all = [...towns, ...spots, ...found].filter((o) => {
    const k = o.label.toLowerCase();
    if (!o.label || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const typed = q.trim();

  return (
    <View style={styles.pick}>
      <View style={styles.search}>
        <Icon name="search" size={18} color={c.r} />
        <TextInput value={q} onChangeText={setQ} autoFocus autoCorrect={false} placeholder={t('plSearchLoc')} placeholderTextColor={c.inkMuted}
          accessibilityLabel={t('plSearchLoc')} style={styles.searchInput} testID="plan-place-q" />
        {looking ? <ActivityIndicator size="small" color={c.inkMuted} /> : null}
      </View>
      <AgText variant="small">{all.length} {t('plPlacesN')}</AgText>
      <ScrollView style={styles.list} nestedScrollEnabled keyboardShouldPersistTaps="handled" testID="plan-place-list">
        <View style={{ gap: 6 }}>
          {typed && !all.some((o) => o.label.toLowerCase() === typed.toLowerCase()) ? (
            <Press accessibilityRole="button" onPress={() => onPick(typed)} style={styles.opt} testID="plan-place-typed">
              <Icon name="plus" size={16} color={c.r} />
              <View style={{ flex: 1 }}>
                <AgText variant="label">{typed}</AgText>
                <AgText variant="small">{t('plUseTyped')}</AgText>
              </View>
            </Press>
          ) : null}
          {all.map((o) => (
            <Press key={o.label + o.sub} accessibilityRole="button" onPress={() => onPick(o.label)} style={styles.opt}>
              <Icon name="pin" size={16} color={c.r} />
              <View style={{ flex: 1 }}>
                <AgText variant="label">{o.label}</AgText>
                {o.sub ? <AgText variant="small">{o.sub}</AgText> : null}
              </View>
              <Icon name="arrowne" size={16} color={c.r} />
            </Press>
          ))}
          {!all.length && !typed ? <AgText variant="small">{t('plNoMatch')}</AgText> : null}
        </View>
      </ScrollView>
    </View>
  );
}

/** A homestay or driver on aangan, places on the route first. */
function ListingPicker({ type, near, onPick }: { type: 'homestay' | 'driver'; near: string[]; onPick: (l: PlanListing) => void }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const [items, setItems] = useState<PlanListing[] | null>(null);
  useEffect(() => {
    let live = true;
    const id = setTimeout(async () => {
      try {
        const list = await listListings({ type, q: q.trim() || undefined, limit: 60 });
        if (live) setItems(list.map((l) => ({ id: l.id, title: l.title, type: l.type, location: l.location, price: l.price, image: l.image })));
      } catch { if (live) setItems([]); }
    }, 300);
    return () => { live = false; clearTimeout(id); };
  }, [q, type]);
  const onRoute = (l: PlanListing) => near.some((p) => (l.location || '').toLowerCase().includes(p.toLowerCase()));
  const sorted = (items || []).slice().sort((a, b) => Number(onRoute(b)) - Number(onRoute(a)) || a.title.localeCompare(b.title));
  const label = type === 'homestay' ? t('plAddStay') : t('plAddDrive');
  return (
    <View style={styles.pick}>
      <View style={styles.search}>
        <Icon name="search" size={18} color={c.r} />
        <TextInput value={q} onChangeText={setQ} autoFocus autoCorrect={false} placeholder={`${t('plSearch')} ${label.toLowerCase()}…`}
          placeholderTextColor={c.inkMuted} accessibilityLabel={`${t('plSearch')} ${label.toLowerCase()}`} style={styles.searchInput} testID={`plan-${type}-q`} />
      </View>
      {items === null ? <ActivityIndicator color={c.r} /> : (
        <>
          <AgText variant="small">{sorted.length ? `${sorted.length} ${t('plFound')}` : t('plNoMatch')}</AgText>
          <ScrollView style={styles.list} nestedScrollEnabled keyboardShouldPersistTaps="handled" testID={`plan-${type}-list`}>
            <View style={{ gap: 6 }}>
              {sorted.map((l) => (
                <Press key={l.id} accessibilityRole="button" onPress={() => onPick(l)} style={styles.opt}>
                  <Icon name={type === 'homestay' ? 'home' : 'car'} size={16} color={c.r} />
                  <View style={{ flex: 1 }}>
                    <AgText variant="label">{l.title}</AgText>
                    <AgText variant="small">{l.location}{l.price ? ` · ${rupees(l.price)}` : ''}</AgText>
                  </View>
                  <Icon name="arrowne" size={16} color={c.r} />
                </Press>
              ))}
            </View>
          </ScrollView>
        </>
      )}
    </View>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The start date: a field like the website's date input, opening a one-month calendar sheet. */
function DateField({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const d = value ? new Date(`${value}T00:00`) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const today = isoOf(new Date());
  const lead = cursor.getDay();
  const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => isoOf(new Date(cursor.getFullYear(), cursor.getMonth(), i + 1)))];
  const move = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <AgText variant="label">{t('plStart')}</AgText>
      <Press accessibilityRole="button" accessibilityLabel={`${t('plStart')}: ${value ? planDate(value) : t('plPickDate')}`} onPress={() => setOpen(true)}
        style={styles.dateBtn} testID="plan-date">
        <AgText variant="input" color={value ? c.inkStrong : c.inkMuted} numberOfLines={1} style={{ flex: 1 }}>{value ? planDate(value) : t('plPickDate')}</AgText>
        <Icon name="down" size={18} color={c.inkMuted} />
      </Press>
      <AgSheet visible={open} onClose={() => setOpen(false)} title={t('plStart')} testID="plan-date-sheet">
        <View style={styles.calHead}>
          <IconButton small label="Previous month" icon="back" onPress={() => move(-1)} />
          <AgText variant="lead">{MONTHS[cursor.getMonth()]} {cursor.getFullYear()}</AgText>
          <View style={{ transform: [{ rotate: '180deg' }] }}><IconButton small label="Next month" icon="back" onPress={() => move(1)} /></View>
        </View>
        <View style={styles.calGrid}>
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <AgText key={i} variant="meta" style={styles.calCell}>{d}</AgText>)}
          {cells.map((iso, i) => {
            if (!iso) return <View key={`p${i}`} style={styles.calCell} />;
            const past = iso < today;
            const on = iso === value;
            return (
              <Press key={iso} accessibilityRole="button" accessibilityState={{ selected: on, disabled: past }} disabled={past}
                accessibilityLabel={planDate(iso)} onPress={() => { onChange(iso); setOpen(false); }}
                style={[styles.calCell, styles.calDay, on && { backgroundColor: c.r }]}>
                <AgText variant="label" color={on ? c.onR : past ? c.inkFaint : c.inkStrong}>{Number(iso.slice(8))}</AgText>
              </Press>
            );
          })}
        </View>
        {value ? <Button variant="text" label={t('plClearDate')} onPress={() => { onChange(''); setOpen(false); }} /> : null}
      </AgSheet>
    </View>
  );
}

/**
 * The planner (website pages/PlanTrip.tsx, prototype plans.js V.plantrip): name and dates → the
 * day-wise route with where you stay and who drives → how many people and the cost per person →
 * check and post. The plan goes to the Feed, where others ask to join.
 */
export default function PlanTrip() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const { state } = useStore();
  const user = state.signedIn && isApiEnabled() ? state.user : null;
  // A draft kept on the way to log in or get the pass comes back where they left it.
  const [i, setI] = useState(() => keptDraft?.i ?? 0);
  const [d, setD] = useState<Draft>(() => keptDraft?.d ?? fresh());
  useEffect(() => { keptDraft = null; }, []);
  const [err, setErr] = useState('');
  const [pick, setPick] = useState<{ day: number } | 'homestay' | 'driver' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState<TripPlan | null>(null);
  // Anyone plans; only a verified person (the pass, or a business with documents verified) posts it in the Feed.
  const [canPost, setCanPost] = useState<boolean | null>(null);
  useEffect(() => {
    if (!user) { setCanPost(null); return undefined; }
    let live = true;
    fetchPlanRights().then((r) => { if (live) setCanPost(!!r.can_post); }).catch(() => { if (live) setCanPost(true); });
    return () => { live = false; };
  }, [user?.id, user?.supportExpiresAt]);
  const scroll = useRef<ScrollViewInstance>(null);

  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const days = useMemo(() => fitDays(d.days, d.nights), [d.days, d.nights]);
  const stops = stopsOf(days);
  const cost = planCosts(d);

  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [i, posted]);

  // Signed out, the plan is kept and they log in; back here it is where they left it.
  const toLogin = () => { keepDraft({ ...d, days }, i); router.push('/(onboarding)/login' as never); };
  const me = user
    ? { id: user.id, name: user.name || t('plTraveller'), avatar: user.avatar ?? null }
    : { id: 'you', name: t('plTraveller'), avatar: null };

  const setDay = (j: number, p: Partial<PlanDay>) => set({ days: days.map((x, k) => (k === j ? { ...x, ...p } : x)) });
  const go = (n: number) => { setErr(''); setPick(null); setI(n); };

  const next = () => {
    if (i === 0) {
      if (!d.title.trim()) return setErr(t('plShort'));
      set({ days });
    }
    if (i === 1) {
      if (stops.length < 2) return setErr(t('plShort'));
      if (stops.length > MAX_STOPS) return setErr(t('plTooMany'));
    }
    go(i + 1);
  };

  const addCover = async () => {
    setErr('');
    try {
      const file = await pickImage();
      setUploading(true);
      set({ cover: await uploadListingImage(file.dataUrl, file.filename) });
    } catch (x) {
      if (!(x instanceof PickCancelled)) setErr((x as Error)?.message || t('plUploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const post = async (visibility: 'public' | 'private' = 'public') => {
    if (!user) { toLogin(); return; }
    setPosting(true);
    setErr('');
    try {
      const extras = d.extra.filter((x) => x.name.trim() && Number(x.amt) > 0).map((x) => `${x.name.trim()}: ${rupees(Number(x.amt))}`);
      const notes = [d.notes.trim(), extras.length ? `${t('plExtraCosts')}: ${extras.join(', ')}` : ''].filter(Boolean).join('\n');
      const plan = await createPlan({
        title: d.title.trim(),
        cover: d.cover || null,
        start_date: d.date || null,
        nights: d.nights,
        seats: d.seats,
        stops: stops.map((place) => ({ place })),
        days: days.map((x, k) => ({ day: k + 1, text: x.text.trim() })).filter((x) => x.text),
        stay_listing_id: d.stay?.id ?? null,
        driver_listing_id: d.driver?.id ?? null,
        cost_per_person: cost.total,
        notes,
        visibility,
      });
      setPosted(plan);
    } catch (e) {
      if (isNotVerified(e)) { setCanPost(false); return; }
      setErr(apiError(e, t('plPostFailed')));
    } finally {
      setPosting(false);
    }
  };

  if (posted) {
    const priv = posted.visibility === 'private';
    const openPlan = () => router.replace(`/plan/${posted.id}` as never);
    const toFeed = () => router.replace('/feed' as never);
    return (
      <Screen>
        <ScreenHeader />
        <Body ref={scroll} contentContainerStyle={styles.page}>
          <View style={styles.done} testID="plan-done">
            <View style={[styles.doneDot, { backgroundColor: c.okBg }]}><Icon name="check" size={32} color={c.ok} /></View>
            <AgText variant="question" accessibilityRole="header">{priv ? t('plDonePrivate') : t('plDone')}</AgText>
            <AgText variant="small">{priv ? t('plDonePrivateS') : t('plDoneS')}</AgText>
            <View style={styles.flowbar}>
              {priv ? (
                <>
                  <Button variant="primary" go label={t('plOpenPlan')} onPress={openPlan} testID="plan-done-open" />
                  <Button label={t('plToFeed')} onPress={toFeed} testID="plan-done-feed" />
                </>
              ) : (
                <>
                  <Button variant="primary" go label={t('plSeeFeed')} onPress={toFeed} testID="plan-done-feed" />
                  <Button label={t('plOpenPlan')} onPress={openPlan} testID="plan-done-open" />
                </>
              )}
            </View>
          </View>
        </Body>
      </Screen>
    );
  }

  const titles = [t('plNameTrip'), t('plRoute'), t('plPeople'), t('plCheck')];

  const costRow = (k: CostKey, lab: string) => {
    const changed = d.adj[k] != null && d.adj[k] !== '';
    return (
      <View style={styles.crow} key={k}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <AgText variant="label">{lab}</AgText>
          {changed ? (
            <Button variant="text" size="sm" label={t('plReset')} style={{ height: undefined, minHeight: 0, paddingHorizontal: 8 }}
              onPress={() => { const a = { ...d.adj }; delete a[k]; set({ adj: a }); }} />
          ) : null}
        </View>
        <View style={styles.cin}>
          <AgText variant="label" color={c.inkMuted}>₹</AgText>
          <TextInput keyboardType="number-pad" value={changed ? d.adj[k] : String(cost.val[k])} accessibilityLabel={lab}
            onChangeText={(v) => set({ adj: { ...d.adj, [k]: v.replace(/[^0-9]/g, '') } })} style={styles.cinInput} testID={`plan-cost-${k}`} />
        </View>
      </View>
    );
  };

  const chosen = (l: PlanListing, type: 'homestay' | 'driver') => (
    <View style={styles.chosen} testID={`plan-chosen-${type}`}>
      <Icon name={type === 'homestay' ? 'home' : 'car'} size={18} color={c.r} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AgText variant="label">{l.title}</AgText>
        <AgText variant="small">{l.location}{l.price ? ` · ${rupees(l.price)}` : ''}</AgText>
      </View>
      <IconButton small label={t('plRemove')} icon="close" onPress={() => set(type === 'homestay' ? { stay: null } : { driver: null })} />
    </View>
  );

  return (
    <Screen>
      <Body ref={scroll} contentContainerStyle={styles.page} testID={`plan-step-${i}`}>
        {/* Back, n/total, the short bar and the time left, as the business sign-up shows it.
            Back steps through the plan first, and leaves the planner from the first step. */}
        <StepProgress total={STEPS} at={i} onBack={i > 0 ? () => go(i - 1) : undefined} testID="plan-progress" />
        <AgText variant="question" accessibilityRole="header">{titles[i]}</AgText>

        {i === 0 ? (
          <>
            <TextField label={t('plNameTrip')} value={d.title} maxLength={MAX_TITLE_LEN} placeholder={t('plNamePh')}
              onChangeText={(v) => set({ title: v })} testID="plan-title" />
            <AgText variant="eyebrow">{t('plCover')}</AgText>
            {d.cover ? (
              <View style={{ gap: 8 }}>
                <Image source={{ uri: fixMediaUrl(d.cover) }} style={[styles.cover, { backgroundColor: c.creme2 }]} accessibilityIgnoresInvertColors />
                <Button variant="text" size="sm" icon="close" label={t('plRemove')} onPress={() => set({ cover: '' })} />
              </View>
            ) : !user ? (
              // Photos upload to their account, so signed out this keeps the plan and asks them to log in.
              <Button icon="download" label={t('plCoverLogin')} onPress={toLogin} testID="plan-cover-login" />
            ) : (
              <Button icon={uploading ? <ActivityIndicator size="small" color={c.r} /> : 'download'} label={t('plCoverS')}
                onPress={() => void addCover()} disabled={uploading} testID="plan-cover" />
            )}
            <View style={styles.two}>
              <DateField value={d.date} onChange={(v) => set({ date: v })} />
              <View style={{ flex: 1 }}>
                <TextField label={t('plNights')} keyboardType="number-pad" value={String(d.nights)} testID="plan-nights"
                  onChangeText={(v) => set({ nights: Math.min(MAX_NIGHTS, Math.max(1, Math.round(Number(v.replace(/[^0-9]/g, '')) || 1))) })} />
              </View>
            </View>
          </>
        ) : null}

        {i === 1 ? (
          <>
            <AgText variant="small">{t('plDaysS')}</AgText>
            <View style={{ gap: 14, marginVertical: 8 }}>
              {days.map((day, j) => {
                const picking = typeof pick === 'object' && pick?.day === j;
                return (
                  <View key={j} style={styles.day} testID={`plan-day-${j + 1}`}>
                    <View style={styles.dayRail}>
                      <View style={[styles.dayDot, { backgroundColor: c.r }]}>
                        <AgText style={{ fontFamily: FONT[600], fontSize: 13, lineHeight: 16 }} color={c.onR}>{j + 1}</AgText>
                      </View>
                      {j < days.length - 1 ? <View style={[styles.dayLine, { borderColor: c.r }]} /> : null}
                    </View>
                    <View style={styles.dayBody}>
                      <View style={styles.dayHead}>
                        <AgText variant="lead">{t('plDay')} {j + 1}</AgText>
                        <AgText variant="small">{dayDate(d.date || null, j)}</AgText>
                      </View>
                      <Press accessibilityRole="button" accessibilityState={{ expanded: picking }} onPress={() => setPick(picking ? null : { day: j })}
                        style={[styles.loc, day.place ? { borderColor: c.r } : null]} testID={`plan-day-place-${j + 1}`}>
                        <Icon name="pin" size={18} color={c.r} />
                        <AgText variant="label" color={day.place ? c.inkStrong : c.inkMuted} numberOfLines={1} style={{ flex: 1, fontSize: 15 }}>
                          {day.place || t('plWhere')}
                        </AgText>
                        <Icon name="search" size={18} color={c.r} />
                      </Press>
                      {picking ? <PlacePicker onPick={(place) => { setDay(j, { place }); setPick(null); }} /> : null}
                      <TextArea value={day.text} maxLength={500} onChangeText={(v) => setDay(j, { text: v })} placeholder={t('plDayPh')}
                        accessibilityLabel={`${t('plDay')} ${j + 1}`} style={{ minHeight: 72 }} testID={`plan-day-text-${j + 1}`} />
                    </View>
                  </View>
                );
              })}
            </View>

            <Box>
              <AgText variant="section" accessibilityRole="header">{t('plStayQ')}</AgText>
              <AgText variant="small">{t('plStayS')}</AgText>
              {d.stay ? chosen(d.stay, 'homestay') : pick === 'homestay'
                ? <ListingPicker type="homestay" near={stops} onPick={(l) => { set({ stay: l }); setPick(null); }} />
                : <Button size="sm" icon="home" label={t('plAddStay')} onPress={() => setPick('homestay')} testID="plan-pick-stay" />}
            </Box>
            <Box>
              <AgText variant="section" accessibilityRole="header">{t('plDrvQ')}</AgText>
              <AgText variant="small">{t('plDrvS')}</AgText>
              {d.driver ? chosen(d.driver, 'driver') : pick === 'driver'
                ? <ListingPicker type="driver" near={stops} onPick={(l) => { set({ driver: l }); setPick(null); }} />
                : <Button size="sm" icon="car" label={t('plAddDrive')} onPress={() => setPick('driver')} testID="plan-pick-driver" />}
            </Box>
          </>
        ) : null}

        {i === 2 ? (
          <>
            <AgText variant="small">{t('plPeopleS')}</AgText>
            <Box>
              <View style={styles.stepper}>
                <Press accessibilityRole="button" accessibilityLabel={t('plFewer')} disabled={d.seats <= 1} onPress={() => set({ seats: Math.max(1, d.seats - 1) })}
                  style={[styles.round, d.seats <= 1 && { opacity: 0.4 }]} testID="plan-seats-minus">
                  <AgText style={styles.roundText} color={c.r}>−</AgText>
                </Press>
                <AgText variant="count" style={{ fontFamily: FONT[400] }} testID="plan-seats">{d.seats}</AgText>
                <Press accessibilityRole="button" accessibilityLabel={t('plMore')} disabled={d.seats >= MAX_SEATS} onPress={() => set({ seats: Math.min(MAX_SEATS, d.seats + 1) })}
                  style={[styles.round, d.seats >= MAX_SEATS && { opacity: 0.4 }]} testID="plan-seats-plus">
                  <AgText style={styles.roundText} color={c.r}>+</AgText>
                </Press>
              </View>
            </Box>
            <Box style={{ gap: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                <AgText variant="eyebrow">{t('plCost')}</AgText>
                <AgText variant="small">{t('plEditHint')}</AgText>
              </View>
              {costRow('stay', t('plCostStay'))}
              {costRow('car', t('plCostCar'))}
              {costRow('guide', t('plCostGuide'))}
              {costRow('spots', t('plCostSpots'))}
              {d.extra.map((x, k) => (
                <View style={styles.crow} key={k}>
                  <TextInput value={x.name} maxLength={60} placeholder={t('plExtraPh')} placeholderTextColor={c.inkMuted} accessibilityLabel={t('plExtraPh')}
                    onChangeText={(v) => set({ extra: d.extra.map((y, n) => (n === k ? { ...y, name: v } : y)) })} style={[styles.cname, { flex: 1 }]} />
                  <View style={styles.cin}>
                    <AgText variant="label" color={c.inkMuted}>₹</AgText>
                    <TextInput keyboardType="number-pad" value={x.amt} accessibilityLabel={x.name || t('plAddCost')} style={styles.cinInput}
                      onChangeText={(v) => set({ extra: d.extra.map((y, n) => (n === k ? { ...y, amt: v.replace(/[^0-9]/g, '') } : y)) })} />
                  </View>
                  <IconButton small label={t('plRemove')} icon="close" onPress={() => set({ extra: d.extra.filter((_, n) => n !== k) })} />
                </View>
              ))}
              <Button size="sm" icon="plus" label={t('plAddCost')} onPress={() => set({ extra: [...d.extra, { name: '', amt: '' }] })}
                style={{ marginTop: 10 }} testID="plan-add-cost" />
              <View style={styles.total}>
                <AgText variant="lead">{t('plCost')}</AgText>
                <AgText variant="price" testID="plan-total">{rupees(cost.total)}</AgText>
              </View>
              <AgText variant="small">{t('plEstimate')}</AgText>
            </Box>
            <TextArea label={t('plNotes')} maxLength={900} value={d.notes} onChangeText={(v) => set({ notes: v })} style={{ minHeight: 96 }} testID="plan-notes" />
          </>
        ) : null}

        {i === 3 ? (
          <PlanCard preview plan={{
            id: 'preview', title: d.title.trim(), cover: d.cover || null, stops: stops.map((place) => ({ place })), days: [],
            start_date: d.date || null, nights: d.nights, seats: d.seats, cost_per_person: cost.total, notes: d.notes,
            visibility: 'public', created_at: '', updated_at: null,
            organiser: me,
            stay: d.stay, driver: d.driver, joined_count: 1, seats_left: d.seats - 1, full: d.seats <= 1,
            members: [{ id: me.id, name: user?.name || '', avatar: me.avatar }],
            viewer: { is_organiser: true, saved: false, join_status: null },
          }} />
        ) : null}
        {i === 3 && user && canPost === false ? (
          <VerifyToPost next="/plan" beforeLeave={() => keepDraft({ ...d, days }, i)} onKeepPrivate={() => void post('private')} busy={posting} />
        ) : null}
        {i === 3 && !user ? <AgText variant="small" testID="plan-login-note">{t('plLoginNote')}</AgText> : null}

        <FieldError testID="plan-err">{err || null}</FieldError>
        <View style={styles.flowbar}>
          {i > 0 ? <Button icon="back" label={t('plBack')} onPress={() => go(i - 1)} testID="plan-back" /> : null}
          {i < 3 ? (
            <Button variant="primary" go label={t('plNext')} onPress={next} testID="plan-next" />
          ) : user && canPost === false ? null : (
            <Button variant="primary" label={user ? t('plPost') : t('plLoginPost')} onPress={() => void post()} disabled={posting || (!!user && canPost === null)}
              icon={posting ? <ActivityIndicator size="small" color={c.onR} /> : 't_trip'} testID="plan-post" />
          )}
        </View>
      </Body>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) =>
  StyleSheet.create({
    page: { gap: 16, paddingTop: 12 },
    flowbar: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
    done: { alignItems: 'flex-start', gap: 12, paddingTop: 24 },
    doneDot: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
    two: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
    cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: 14 },
    dateBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 50, paddingHorizontal: 20, borderRadius: 999, borderWidth: 1, borderColor: c.outline, backgroundColor: c.surface },
    calHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
    calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    calCell: { width: `${100 / 7}%`, height: 44, textAlign: 'center', textAlignVertical: 'center', lineHeight: 44 },
    calDay: { alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
    day: { flexDirection: 'row', gap: 12 },
    dayRail: { width: 28, alignItems: 'center' },
    dayDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    dayLine: { flex: 1, borderLeftWidth: 2, borderStyle: 'dotted', marginTop: 2, marginBottom: -14 },
    dayBody: { flex: 1, minWidth: 0, gap: 10, padding: 12, borderWidth: 1, borderColor: c.hairline, borderRadius: 18, backgroundColor: c.surface },
    dayHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
    loc: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, paddingHorizontal: 16, borderWidth: 1, borderColor: c.outline, borderRadius: 25, backgroundColor: c.surface },
    pick: { gap: 8, padding: 8, borderRadius: 14, backgroundColor: c.creme2 },
    search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 16, borderWidth: 1, borderColor: c.outline, borderRadius: 26, backgroundColor: c.surface },
    searchInput: { flex: 1, minWidth: 0, height: '100%', color: c.inkStrong, fontFamily: FONT[400], fontSize: 15 },
    list: { maxHeight: 300 },
    opt: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: c.hairline, borderRadius: 12, backgroundColor: c.surface },
    chosen: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingRight: 8, paddingLeft: 12, borderWidth: 1, borderColor: c.r, borderRadius: 14, backgroundColor: c.surface },
    stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    round: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.rTint, alignItems: 'center', justifyContent: 'center' },
    roundText: { fontFamily: FONT[500], fontSize: 22, lineHeight: 26 },
    crow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: c.hairline },
    cin: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    cinInput: { width: 96, height: 38, paddingHorizontal: 10, borderWidth: 1, borderColor: c.hairline, borderRadius: 10, backgroundColor: c.surface, color: c.inkStrong, textAlign: 'right', fontFamily: FONT[600], fontSize: 15 },
    cname: { height: 38, paddingHorizontal: 10, borderWidth: 1, borderColor: c.hairline, borderRadius: 10, backgroundColor: c.surface, color: c.inkStrong, fontFamily: FONT[400], fontSize: 14 },
    total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 10, marginBottom: 4 },
  });
