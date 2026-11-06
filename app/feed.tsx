import { useFocusEffect, useRouter } from 'expo-router';
import { Newspaper, PencilSimpleLine } from 'phosphor-react-native';
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { isApiEnabled } from '@/api/client';
import {
  deletePost,
  fetchFeed,
  fetchMyPosts,
  type CanPostReason,
  type HostPostDTO,
} from '@/api/endpoints';
import { Card, PrimaryButton, ReportSheet, Screen, Txt, useToast } from '@/components';
import type { ReportTarget } from '@/components';
import { PostCard } from '@/components/feed/PostCard';
import { useNavClearance } from '@/components/useNavClearance';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { useAudience } from '@/lib/audience';
import { colors, gutter, readingMax } from '@/theme';

/**
 * HOST FEED — what hosts say about their own places, newest first, for everyone.
 *
 * A host who may post gets a "Share an update" button at the top, and sees their own hidden posts
 * (with the reason) above the feed. Readers get Report on every post that is not theirs.
 */
export default function FeedScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
  const navClear = useNavClearance();
  const { state } = useStore();
  const signedIn = state.signedIn && isApiEnabled();
  // Posting and editing are business-side actions (website: pages/Feed.tsx). A host browsing as a
  // traveller sees the feed as travellers do; their own posts are tagged instead.
  const business = useAudience().side === 'business';

  const [posts, setPosts] = useState<HostPostDTO[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canPost, setCanPost] = useState(false);
  const [reason, setReason] = useState<CanPostReason>(null);
  const [myHidden, setMyHidden] = useState<HostPostDTO[]>([]);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const loadingMoreRef = useRef(false);

  const load = useCallback(async () => {
    if (!isApiEnabled()) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const page = await fetchFeed({ limit: 20 });
      setPosts(page.posts);
      setNextBefore(page.next_before);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
    if (signedIn) {
      fetchMyPosts()
        .then((mine) => {
          setCanPost(mine.can_post);
          setReason(mine.reason);
          setMyHidden(mine.posts.filter((p) => p.hidden));
        })
        .catch(() => setCanPost(false));
    }
  }, [signedIn]);

  // Reload whenever the screen comes back into view, e.g. after writing or editing a post.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const more = async () => {
    if (!nextBefore || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const page = await fetchFeed({ before: nextBefore, limit: 20 });
      setPosts((p) => [...p, ...page.posts]);
      setNextBefore(page.next_before);
    } catch {
      // The next scroll will try again.
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  };

  const confirmDelete = (post: HostPostDTO) => {
    Alert.alert(t('feedDeleteTitle'), t('feedDeleteBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('feedDelete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePost(post.id);
            toast.success(t('feedDeleted'));
            void load();
          } catch (err) {
            toast.error((err as Error).message);
          }
        },
      },
    ]);
  };

  const isMine = (p: HostPostDTO) => signedIn && p.author_user_id === state.user.id;
  const edit = (p: HostPostDTO) => router.push(`/feed-compose?id=${p.id}` as never);

  // The website's feed heading: "From our hosts" over "Host feed", then the line under it.
  const heading = (
    <View testID="feed-heading">
      <View style={styles.eyebrow}>
        <Newspaper size={14} color={colors.flag} weight="bold" />
        <Txt font="bodyBold" size={11} color={colors.flag} letterSpacing={1.4}>
          {t('feedStripEyebrow').toUpperCase()}
        </Txt>
      </View>
      <Txt font="displayBlack" size={26} style={{ letterSpacing: -0.6, marginTop: 6 }}>
        {t('feedTitle')}
      </Txt>
    </View>
  );

  const header = (
    <View>
      {heading}
      <Txt size={13} lineHeight={19} color={colors.textMuted} style={{ marginTop: 6 }}>
        {t('feedSubtitle')}
      </Txt>
      {business && canPost ? (
        <PrimaryButton
          label={t('feedCompose')}
          onPress={() => router.push('/feed-compose' as never)}
          style={{ marginTop: 14 }}
        />
      ) : business && signedIn && (reason === 'not_verified' || reason === 'plan_not_live') ? (
        <Card style={styles.note}>
          <Txt size={12.5} lineHeight={18} color={colors.textMuted}>
            {reason === 'not_verified' ? t('feedCannotPostUnverified') : t('feedCannotPostPlan')}
          </Txt>
        </Card>
      ) : null}
      {(business ? myHidden : []).map((p) => (
        <View key={p.id} style={{ marginTop: 12 }}>
          <PostCard post={p} isMine onEdit={edit} onDelete={confirmDelete} />
        </View>
      ))}
      <View style={{ height: 14 }} />
    </View>
  );

  return (
    <Screen>
      {loading ? (
        <>
          <View style={[styles.list, { paddingTop: 14 }]}>{heading}</View>
          <View style={styles.centre}>
            <ActivityIndicator color={colors.green} />
          </View>
        </>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(p) => p.id}
          contentContainerStyle={[styles.list, { paddingBottom: navClear + 24 }]}
          ListHeaderComponent={header}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => (
            <PostCard
              post={item}
              isMine={business && isMine(item)}
              ownBusiness={!business && isMine(item)}
              canReport={signedIn && !isMine(item)}
              onEdit={edit}
              onDelete={confirmDelete}
              onReport={(p) => setReportTarget({ type: 'post', id: p.id, authorId: p.author_user_id, authorName: p.host.name })}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <PencilSimpleLine size={28} color={colors.textFaint} />
              <Txt size={13} lineHeight={19} color={colors.textMuted} center style={{ marginTop: 8 }}>
                {error ?? t('feedEmpty')}
              </Txt>
            </View>
          }
          ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.green} style={{ marginTop: 16 }} /> : !signedIn ? (
            // As the website's feed: an invitation for visitors who run a business.
            <Txt size={13} color={colors.textMuted} center style={{ marginTop: 22 }}>
              {t('feedHostCta')}{' '}
              <Txt font="bodyBold" size={13} color={colors.pine} style={{ textDecorationLine: 'underline' }} onPress={() => router.push('/provider/join' as never)}>
                {t('feedHostCtaLink')}
              </Txt>
            </Txt>
          ) : null}
          onEndReached={() => void more()}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.green} />}
        />
      )}

      <ReportSheet
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onBlocked={() => void load()}
        onNeedsAccount={() => router.push('/(onboarding)/login')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: gutter, paddingTop: 14, width: '100%', maxWidth: readingMax, alignSelf: 'center' },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  note: { marginTop: 14, padding: 14 },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
});
