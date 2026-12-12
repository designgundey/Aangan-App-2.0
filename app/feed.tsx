import type { ScrollViewInstance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { AgText, Box, Button, FieldError, FONT, Icon, IconButton, Press, useAg, useAgStyles, type Ag } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { deletePost, fetchFeed, fetchMyPosts, fetchPost, type CanPostReason, type HostPostDTO } from '@/api/endpoints';
import { fetchPlans, type TripPlan } from '@/api/plans';
import { Body, ReportSheet, Screen, useToast } from '@/components';
import type { ReportTarget } from '@/components';
import { HillWeather } from '@/components/feed/HillWeather';
import { HostSites } from '@/components/feed/HostSites';
import { PostCard } from '@/components/feed/PostCard';
import { PostComposer } from '@/components/feed/PostComposer';
import { TitleTrack } from '@/components/feed/TitleTrack';
import { PlanCard } from '@/components/plans/PlanCard';
import { useI18n, type StringKey } from '@/i18n';
import { useAudience } from '@/lib/audience';
import { useStore } from '@/state/store';

/** What "Show me" can include: the kinds the app has data for. */
type Kind = 'weather' | 'plans' | 'sites' | 'posts';
const KINDS: Array<{ k: Kind; label: StringKey }> = [
  { k: 'weather', label: 'fdKindWeather' },
  { k: 'plans', label: 'plKindPlans' },
  { k: 'sites', label: 'fdKindSites' },
  { k: 'posts', label: 'plKindPosts' },
];
const ALL: Kind[] = KINDS.map((x) => x.k);
const SHOW_KEY = 'aangan-feed-show';

/**
 * THE FEED (website pages/Feed.tsx): the title track, a filter and Plan a trip (and Create a post
 * on the business side), then the hill weather, trip plans, business websites and host posts.
 * "Show me" narrows it to the kinds picked, remembered on the device. Anyone reads it; a host who
 * can post writes (and edits) in the composer at the top, from the business side, and sees their
 * own hidden posts with the reason. A shared link (/feed?post=<id>) opens that post on arrival;
 * /feed?compose=1 opens the composer and /feed?compose=1&edit=<id> opens it on that post (the old
 * /feed-compose screen forwards here).
 */
export default function FeedScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
  const { state } = useStore();
  const user = state.signedIn && isApiEnabled() ? state.user : null;
  // Posting and editing are business-side actions. A host browsing as a traveller sees the feed as
  // travellers do; their own posts are tagged so it is clear whose they are.
  const business = useAudience().side === 'business';

  const [posts, setPosts] = useState<HostPostDTO[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [canPost, setCanPost] = useState(false);
  const [reason, setReason] = useState<CanPostReason>(null);
  // Every business sees Create a post; one that may not post yet is told why on tap.
  const [postGate, setPostGate] = useState(false);
  const [mine, setMine] = useState<HostPostDTO[]>([]);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [editing, setEditing] = useState<HostPostDTO | null>(null);
  const [composing, setComposing] = useState(false);
  const bodyRef = useRef<ScrollViewInstance>(null);

  const params = useLocalSearchParams<{ post?: string; compose?: string; edit?: string }>();
  // A shared link (/feed?post=<id>) opens that post on arrival.
  const sharedPostId = typeof params.post === 'string' && params.post ? params.post : null;
  const editParam = typeof params.edit === 'string' && params.edit ? params.edit : null;
  const composeParam = params.compose === '1' || !!editParam;

  // A shared post always shows, whatever the reader last picked.
  const [show, setShow] = useState<Kind[]>(ALL);
  useEffect(() => {
    if (sharedPostId) return;
    AsyncStorage.getItem(SHOW_KEY)
      .then((v) => {
        const list = JSON.parse(v || 'null');
        if (Array.isArray(list)) setShow(ALL.filter((k) => list.includes(k)));
      })
      .catch(() => {});
  }, [sharedPostId]);
  useEffect(() => {
    if (sharedPostId) setShow(ALL);
  }, [sharedPostId]);
  const save = (list: Kind[]) => {
    setShow(list);
    void AsyncStorage.setItem(SHOW_KEY, JSON.stringify(list)).catch(() => {});
  };
  const toggleKind = (k: Kind) => save(show.includes(k) ? show.filter((x) => x !== k) : ALL.filter((x) => x === k || show.includes(x)));
  const all = show.length === ALL.length;
  const [filterOpen, setFilterOpen] = useState(false);

  // Trip plans travellers posted, newest first, in their own section.
  const [plans, setPlans] = useState<TripPlan[] | null>(null);
  const [plansNext, setPlansNext] = useState<string | null>(null);
  const [plansMore, setPlansMore] = useState(false);
  const loadPlans = useCallback(async () => {
    if (!isApiEnabled()) { setPlans([]); return; }
    try {
      const page = await fetchPlans({ limit: 10 });
      setPlans(page.plans);
      setPlansNext(page.nextBefore);
    } catch {
      setPlans([]);
    }
  }, []);
  const morePlans = async () => {
    if (!plansNext || plansMore) return;
    setPlansMore(true);
    try {
      const page = await fetchPlans({ before: plansNext, limit: 10 });
      setPlans((p) => [...(p || []), ...page.plans]);
      setPlansNext(page.nextBefore);
    } catch {
      toast.error(t('fdLoadFailed'));
    } finally {
      setPlansMore(false);
    }
  };

  const load = useCallback(async () => {
    if (!isApiEnabled()) { setLoading(false); return; }
    setError('');
    try {
      const page = await fetchFeed({ limit: 20 });
      let list = page.posts;
      // An older shared post is not on the first page: fetch it and put it on top.
      if (sharedPostId && !list.some((p) => p.id === sharedPostId)) {
        try {
          const shared = await fetchPost(sharedPostId);
          if (shared) list = [shared, ...list];
        } catch { /* gone or hidden: show the feed as usual */ }
      }
      setPosts(list);
      setNextBefore(page.next_before);
    } catch {
      setError(t('fdLoadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t, sharedPostId]);

  const userId = user?.id;
  const loadMine = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetchMyPosts();
      setCanPost(res.can_post);
      setReason(res.reason);
      setMine(res.posts);
    } catch {
      setCanPost(false);
    }
  }, [userId]);

  // Reload whenever the Feed comes back into view, e.g. after writing a post or posting a plan.
  useFocusEffect(
    useCallback(() => {
      void load();
      void loadMine();
      void loadPlans();
    }, [load, loadMine, loadPlans]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([load(), loadMine(), loadPlans()]);
    setRefreshing(false);
  };

  const more = async () => {
    if (!nextBefore || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchFeed({ before: nextBefore, limit: 20 });
      setPosts((p) => [...p, ...page.posts]);
      setNextBefore(page.next_before);
    } catch {
      toast.error(t('fdLoadFailed'));
    } finally {
      setLoadingMore(false);
    }
  };

  const onSaved = () => {
    setEditing(null);
    setComposing(false);
    void load();
    void loadMine();
  };

  const remove = (post: HostPostDTO) => {
    Alert.alert(t('fpDeleteConfirm'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('feedDelete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePost(post.id);
            toast.success(t('feedDeleted'));
            onSaved();
          } catch (err) {
            toast.error((err as Error).message || t('fpPostFailed'));
          }
        },
      },
    ]);
  };

  const startEdit = (post: HostPostDTO) => {
    setEditing(post);
    setComposing(true);
    bodyRef.current?.scrollTo({ y: 0, animated: true });
  };

  // /feed?compose=1 (and the old /feed-compose screen) opens the composer; with &edit=<id> it opens
  // on that post once the host's own posts are in.
  const composeOpened = useRef(false);
  useEffect(() => {
    if (!composeParam || composeOpened.current) return;
    if (!editParam) {
      composeOpened.current = true;
      setComposing(true);
      return;
    }
    const post = mine.find((p) => p.id === editParam);
    if (post) {
      composeOpened.current = true;
      startEdit(post);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composeParam, editParam, mine]);

  const myHidden = business ? mine.filter((p) => p.hidden) : [];
  const isMine = (p: HostPostDTO) => !!user && p.author_user_id === user.id;
  const showWeather = show.includes('weather');
  const showPlans = show.includes('plans');
  const showSites = show.includes('sites');
  const showPosts = show.includes('posts');
  const heading = (text: string) => (show.length > 1 ? <AgText variant="section" accessibilityRole="header" style={{ marginTop: 8 }}>{text}</AgText> : null);

  return (
    <Screen>
      <Body ref={bodyRef} contentContainerStyle={styles.page} testID="feed-page"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={c.r} />}>
        <View style={{ gap: 8, marginVertical: 8 }}>
          <TitleTrack />
          <View style={styles.bar}>
            <View>
              <IconButton label={t('fdFilter')} icon={<Icon name="filter" size={22} color={c.r} />} onPress={() => setFilterOpen((v) => !v)} testID="feed-filter" />
              {!all ? <View pointerEvents="none" style={[styles.fdot, { backgroundColor: c.r }]} /> : null}
            </View>
            {user && business ? (
              <Button size="sm" go icon="news" label={t('fdCreatePost')} style={styles.barBtn}
                onPress={() => {
                  if (!canPost) { setPostGate((v) => !v); return; }
                  if (composing) setEditing(null);
                  setComposing((v) => !v);
                }} testID="feed-create-post" />
            ) : null}
            {/* Anyone plans a trip, on either side; posting it in the Feed needs a verified person. */}
            <Button size="sm" variant="primary" go icon="t_trip" label={t('plPlanTrip')} style={styles.barBtn} onPress={() => router.push('/plan' as never)} testID="feed-plan-trip" />
          </View>
          {filterOpen ? (
            <View style={styles.pop} testID="feed-filter-sheet">
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <AgText style={{ fontFamily: FONT[600], fontSize: 16, lineHeight: 22 }} color={c.inkStrong}>{t('fdFilter')}</AgText>
                <IconButton label={t('fdClose')} icon="close" onPress={() => setFilterOpen(false)} />
              </View>
              <AgText variant="eyebrow" style={{ marginTop: 6 }}>{t('fdShowMe')}</AgText>
              <View style={styles.fchips}>
                <FilterChip label={t('fdKindAll')} on={all} onPress={() => save(all ? [] : ALL)} testID="feed-show-all" />
                {KINDS.map((x) => (
                  <FilterChip key={x.k} label={t(x.label)} on={show.includes(x.k)} onPress={() => toggleKind(x.k)} testID={`feed-show-${x.k}`} />
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <Button size="sm" label={t('fdClearFilters')} onPress={() => save(ALL)} testID="feed-filter-clear" />
                <Button size="sm" label={t('fdDone')} onPress={() => setFilterOpen(false)} testID="feed-filter-done" />
              </View>
            </View>
          ) : null}
        </View>

        {user && business && canPost && (composing || editing) ? (
          <PostComposer editing={editing} onSaved={onSaved} onCancelEdit={() => { setEditing(null); setComposing(false); }} />
        ) : null}
        {user && business && !canPost && postGate ? (
          <Box testID="feed-post-gate">
            <AgText variant="small" color={c.ink7}>
              {reason === 'not_verified' ? t('feedCannotPostUnverified') : reason === 'plan_not_live' ? t('feedCannotPostPlan') : t('fdCannotPostNobiz')}
            </AgText>
            {reason === 'not_verified' || reason === 'plan_not_live'
              ? <Button size="sm" go label={t('fdBusinessDashboard')} onPress={() => router.push('/(provider)/dashboard' as never)} />
              : <Button size="sm" go label={t('fdSetUpBiz')} onPress={() => router.push('/provider/join' as never)} />}
          </Box>
        ) : null}

        {showWeather ? <HillWeather /> : null}

        {showPlans ? (
          <View style={{ gap: 12 }} testID="feed-plans">
            {heading(t('plKindPlans'))}
            {plans === null ? (
              <ActivityIndicator color={c.inkMuted} style={{ paddingVertical: 24 }} />
            ) : plans.length === 0 ? (
              <Box testID="feed-plans-empty">
                <View><Icon name="t_trip" size={24} color={c.r} /></View>
                <AgText variant="body">{t('plEmpty')}</AgText>
                <Button size="sm" go label={t('plPlanTrip')} onPress={() => router.push('/plan' as never)} />
              </Box>
            ) : (
              <>
                {plans.map((p) => (
                  <PlanCard key={p.id} plan={p} onChange={(np) => setPlans((list) => (list || []).map((x) => (x.id === np.id ? np : x)))} />
                ))}
                {plansNext ? (
                  <Button label={t('plLoadMore')} onPress={() => void morePlans()} disabled={plansMore} center style={{ alignSelf: 'center' }}
                    icon={plansMore ? <ActivityIndicator size="small" color={c.r} /> : undefined} testID="feed-plans-more" />
                ) : null}
              </>
            )}
          </View>
        ) : null}

        {showSites && !loading ? <HostSites posts={posts} /> : null}

        {showPosts ? (
          <View style={{ gap: 12 }}>
            {heading(t('plKindPosts'))}
            {myHidden.map((p) => <PostCard key={p.id} post={p} isMine onEdit={startEdit} onDelete={remove} />)}
            {loading ? (
              <ActivityIndicator color={c.inkMuted} style={{ paddingVertical: 48 }} />
            ) : error ? (
              <Box>
                <FieldError>{error}</FieldError>
                <Button size="sm" label={t('plRetry')} onPress={() => void load()} />
              </Box>
            ) : posts.length === 0 ? (
              <Box testID="feed-empty">
                <View><Icon name="news" size={24} color={c.r} /></View>
                <AgText variant="body">{t('fdEmpty')}</AgText>
                {!business ? <Button size="sm" go label={t('fdListCta')} onPress={() => router.push('/provider/join' as never)} /> : null}
              </Box>
            ) : (
              <View style={{ gap: 12 }} testID="feed-list">
                {posts.map((p) => (
                  <PostCard key={p.id} post={p}
                    isMine={business && isMine(p)}
                    ownBusiness={!business && isMine(p)}
                    canReport={!!user && !isMine(p)}
                    onEdit={startEdit}
                    onDelete={remove}
                    onReport={(post) => setReportTarget({ type: 'post', id: post.id, authorId: post.author_user_id, authorName: post.host.name })}
                    autoOpen={p.id === sharedPostId} />
                ))}
                {nextBefore ? (
                  <Button label={t('plLoadMore')} onPress={() => void more()} disabled={loadingMore} center style={{ alignSelf: 'center' }}
                    icon={loadingMore ? <ActivityIndicator size="small" color={c.r} /> : undefined} testID="feed-more" />
                ) : null}
              </View>
            )}
          </View>
        ) : null}

        {show.length === 0 ? (
          <Box testID="feed-nothing-picked"><AgText variant="body">{t('fdNonePicked')}</AgText></Box>
        ) : null}
      </Body>

      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} onBlocked={() => void load()}
        onNeedsAccount={() => router.push('/(onboarding)/login' as never)} />
    </Screen>
  );
}

/** A "Show me" choice: a round tick and the label, filled with the accent tint when on (.ag-feed-fchip). */
function FilterChip({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID?: string }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <Press accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} testID={testID}
      style={[styles.fchip, on && { backgroundColor: c.rTint, borderColor: c.r }]}>
      <View style={[styles.tick, on && { borderColor: c.r, backgroundColor: c.r }]}>
        {on ? <View style={styles.tickDot} /> : null}
      </View>
      <AgText style={{ fontFamily: FONT[500], fontSize: 13, lineHeight: 18 }} color={on ? c.r : c.inkStrong}>{label}</AgText>
    </Press>
  );
}

const makeStyles = ({ c }: Ag) =>
  StyleSheet.create({
    page: { gap: 16, paddingTop: 4 },
    bar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    barBtn: { flexShrink: 1, paddingLeft: 12 },
    fdot: { position: 'absolute', top: 8, right: 8, width: 8, height: 8, borderRadius: 4 },
    pop: { gap: 8, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface, boxShadow: '0 18px 40px rgba(0,0,0,0.35)' },
    fchips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    fchip: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingLeft: 10, paddingRight: 14, borderRadius: 18, borderWidth: 1, borderColor: c.outline },
    tick: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: c.outline, alignItems: 'center', justifyContent: 'center' },
    tickDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' },
  });
