import type { TextInputInstance } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowUpRight } from 'phosphor-react-native/src/icons/ArrowUpRight';
import { ChatCircle } from 'phosphor-react-native/src/icons/ChatCircle';
import { Heart } from 'phosphor-react-native/src/icons/Heart';
import { PaperPlaneRight } from 'phosphor-react-native/src/icons/PaperPlaneRight';
import { SealCheck } from 'phosphor-react-native/src/icons/SealCheck';
import { ShareNetwork } from 'phosphor-react-native/src/icons/ShareNetwork';
import { Smiley } from 'phosphor-react-native/src/icons/Smiley';
import { Trash } from 'phosphor-react-native/src/icons/Trash';
import { X } from 'phosphor-react-native/src/icons/X';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Ag, Icon, useAg, useAgStyles } from '@/ag';
import { isApiEnabled } from '@/api/client';
import {
  addPostComment,
  deletePostComment,
  fetchPostComments,
  setPostReaction,
  type HostPostDTO,
  type PostCommentDTO,
  type PostEngagement,
} from '@/api/endpoints';
import { Avatar } from '@/components/Avatar';
import { Photo } from '@/components/Photo';
import { useToast } from '@/components/Toast';
import { Txt } from '@/components/Txt';
import { Touch } from '@/components/ui';
import { useI18n } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { applyReaction, REACTIONS, topReactions, type ReactionKind } from '@/lib/reactions';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { ago } from '@/lib/timeAgo';
import { useStoreSelect } from '@/state/store';
import { radius, touch } from '@/theme';

/** "5 min ago", "3 h ago", "2 d ago", then the date (the website's timeAgo). */
export function useAgo() {
  const { t } = useI18n();
  return (iso: string) => {
    const a = ago(iso);
    if (a.unit === 'now') return t('feedJustNow');
    if (a.unit === 'min') return t('feedMinAgo', { count: a.count });
    if (a.unit === 'h') return t('feedHoursAgo', { count: a.count });
    if (a.unit === 'd') return t('feedDaysAgo', { count: a.count });
    if (a.unit !== 'date') return '';
    return a.date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };
}

/** The link that opens one post on the website's feed. */
export const postLink = (id: string) => `${WEB_BASE}/feed?post=${encodeURIComponent(id)}`;

/** Like, comment, share and report under a post, as on the website. Liking and commenting need a sign-in. */
export function PostActionBar({
  post,
  engagement,
  onEngagement,
  onComment,
  onReport,
}: {
  post: HostPostDTO;
  engagement: PostEngagement;
  onEngagement: (e: PostEngagement) => void;
  onComment: () => void;
  /** Readers who may report the post get a Report button at the end of the row (website PostActionBar). */
  onReport?: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const storeSignedIn = useStoreSelect((s) => s.signedIn);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const mine = engagement.my_reaction ?? (engagement.liked_by_me ? 'heart' : null);
  const mineEmoji = REACTIONS.find((r) => r.kind === mine)?.emoji;
  const top = topReactions(engagement);

  // Board: more than one reaction. Picking one replaces yours; picking yours again takes it back.
  const react = async (kind: ReactionKind | null) => {
    if (!storeSignedIn || !isApiEnabled()) {
      router.push('/(onboarding)/login?next=%2Ffeed' as never);
      return;
    }
    setPicking(false);
    const before = engagement;
    // Show it straight away; the server's count replaces it a moment later.
    onEngagement(applyReaction(engagement, kind));
    setBusy(true);
    try {
      onEngagement(await setPostReaction(post.id, kind));
    } catch {
      onEngagement(before);
      toast.error(t('feedLikeFailed'));
    } finally {
      setBusy(false);
    }
  };
  const toggleLike = () => react(mine ? null : 'heart');

  const share = () => {
    void Share.share({ title: post.host.name, message: `${post.host.name}: ${post.body.slice(0, 120)}\n${postLink(post.id)}` });
  };

  return (
    <View style={styles.bar} testID={`post-actions-${post.id}`}>
      {picking ? (
        <View style={styles.picker} testID={`post-reactions-${post.id}`}>
          {REACTIONS.map((r) => (
            <Touch
              key={r.kind}
              accessibilityRole="button"
              accessibilityState={{ selected: mine === r.kind }}
              onPress={() => void react(mine === r.kind ? null : r.kind)}
              style={[styles.pick, mine === r.kind && styles.pickOn]}
              testID={`post-reaction-${r.kind}-${post.id}`}
            >
              <Txt size={22}>{r.emoji}</Txt>
            </Touch>
          ))}
        </View>
      ) : null}
      <Touch
        accessibilityRole="button"
        accessibilityLabel={t('feedLike')}
        accessibilityState={{ selected: !!mine }}
        disabled={busy}
        onPress={() => void toggleLike()}
        style={styles.barBtn}
        testID={`post-like-${post.id}`}
      >
        {mine && mine !== 'heart' ? (
          <Txt size={19}>{mineEmoji}</Txt>
        ) : (
          <Heart size={21} weight={mine ? 'fill' : 'regular'} color={mine ? c.fail : c.inkStrong} />
        )}
        {/* The word, as the website's button says it, then the top reactions and the count. */}
        <Txt font="bodyBold" size={13} color={mine ? c.r : c.inkStrong}>
          {t('feedLike')}
          {top.length > 1 ? ` ${top.join('')}` : ''}
          {engagement.like_count ? ` · ${engagement.like_count}` : ''}
        </Txt>
      </Touch>
      <Touch
        accessibilityRole="button"
        accessibilityLabel="Choose a reaction"
        disabled={busy}
        onPress={() => (storeSignedIn ? setPicking((v) => !v) : void react('heart'))}
        style={styles.barBtn}
        testID={`post-react-${post.id}`}
      >
        <Smiley size={19} color={c.inkMuted} />
      </Touch>
      <Touch accessibilityRole="button" accessibilityLabel={t('feedComment')} onPress={onComment} style={styles.barBtn} testID={`post-comment-${post.id}`}>
        <ChatCircle size={21} color={c.inkStrong} />
        {engagement.comment_count ? <Txt font="bodyBold" size={13}>{engagement.comment_count}</Txt> : null}
      </Touch>
      <Touch accessibilityRole="button" accessibilityLabel={t('feedShare')} onPress={share} style={[styles.barBtn, { marginLeft: 'auto' }]} testID={`post-share-${post.id}`}>
        <ShareNetwork size={21} color={c.inkStrong} />
      </Touch>
      {onReport ? (
        <Touch accessibilityRole="button" accessibilityLabel={t('reportReviewLink')} onPress={onReport} style={styles.barBtn} testID={`post-report-${post.id}`}>
          <Icon name="flag" size={21} color={c.inkStrong} />
        </Touch>
      ) : null}
    </View>
  );
}

/**
 * The whole post opened up: host, full text, every photo at full width, likes and the comments
 * with a box to add one. Opened by tapping a post anywhere, not only its photo.
 */
export function PostViewer({
  post,
  engagement,
  onEngagement,
  onClose,
  focusComment = false,
}: {
  post: HostPostDTO;
  engagement: PostEngagement;
  onEngagement: (e: PostEngagement) => void;
  onClose: () => void;
  focusComment?: boolean;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const storeSignedIn = useStoreSelect((s) => s.signedIn);
  const signedIn = storeSignedIn && isApiEnabled();
  const [comments, setComments] = useState<PostCommentDTO[] | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);
  const photos = (post.photos ?? []).map((p) => fixMediaUrl(p) ?? p);
  const when = useAgo();
  // The listing the post is about (the website's ListingLink); opening it closes the post.
  const openListing = () => {
    if (!post.listing) return;
    onClose();
    router.push((post.listing.type === 'homestay' ? `/stay/${post.listing.id}` : `/listing/${post.listing.id}`) as never);
  };

  useEffect(() => {
    let live = true;
    if (!isApiEnabled()) {
      setComments([]);
      return;
    }
    fetchPostComments(post.id)
      .then((c) => live && setComments(c))
      .catch(() => live && setComments([]));
    return () => {
      live = false;
    };
  }, [post.id]);

  useEffect(() => {
    if (focusComment && signedIn) setTimeout(() => inputRef.current?.focus(), 300);
  }, [focusComment, signedIn]);

  const send = async () => {
    if (!signedIn) {
      onClose();
      router.push('/(onboarding)/login?next=%2Ffeed' as never);
      return;
    }
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    try {
      const c = await addPostComment(post.id, body);
      setComments((list) => [...(list ?? []), c]);
      setDraft('');
      onEngagement({ ...engagement, comment_count: engagement.comment_count + 1 });
    } catch (err) {
      toast.error((err as Error).message || t('feedCommentFailed'));
    } finally {
      setSending(false);
    }
  };

  const remove = async (c: PostCommentDTO) => {
    try {
      await deletePostComment(post.id, c.id);
      setComments((list) => (list ?? []).filter((x) => x.id !== c.id));
      onEngagement({ ...engagement, comment_count: Math.max(0, engagement.comment_count - 1) });
    } catch {
      toast.error(t('feedCommentFailed'));
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={[styles.viewer, { paddingTop: insets.top }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.viewerHead}>
          <Avatar uri={fixMediaUrl(post.host.image)} letter={(post.host.name || '?').charAt(0).toUpperCase()} size={38} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.nameRow}>
              <Txt font="bodyBold" size={14} numberOfLines={1} style={{ flexShrink: 1 }}>
                {post.host.name}
              </Txt>
              {post.host.verified ? <SealCheck size={14} weight="fill" color={c.r} /> : null}
            </View>
            <Txt size={11} color={c.inkMuted} numberOfLines={1}>
              {post.host.location} · {when(post.created_at)}
            </Txt>
          </View>
          <Touch accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close} testID="post-viewer-close">
            <X size={20} color={c.inkStrong} />
          </Touch>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <Txt size={15} lineHeight={23} color={c.ink7}>
            {post.body}
          </Txt>
          {photos.map((src, i) => (
            <Photo key={src + i} uri={src} height={300} radius={radius.tile} style={{ marginTop: 10 }} label={t('feedPhotoAlt', { name: post.host.name })} />
          ))}

          {post.listing ? (
            <Touch accessibilityRole="link" accessibilityLabel={post.listing.title} onPress={openListing} style={styles.listing} testID={`post-viewer-listing-${post.id}`}>
              <Photo uri={fixMediaUrl(post.listing.image) ?? ''} width={48} height={48} radius={12} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt size={10} color={c.inkFaint} style={{ letterSpacing: 0.8 }}>
                  {t('feedAboutListing').toUpperCase()}
                </Txt>
                <Txt font="bodyBold" size={13} numberOfLines={1}>
                  {post.listing.title}
                </Txt>
              </View>
              <ArrowUpRight size={18} color={c.r} />
            </Touch>
          ) : null}

          <PostActionBar post={post} engagement={engagement} onEngagement={onEngagement} onComment={() => inputRef.current?.focus()} />

          <Txt font="bodyBold" size={11} color={c.inkMuted} style={{ marginTop: 14, letterSpacing: 1 }}>
            {t('feedComments').toUpperCase()}
          </Txt>
          {comments === null ? (
            <ActivityIndicator color={c.r} style={{ marginTop: 16 }} />
          ) : comments.length === 0 ? (
            <Txt size={13} color={c.inkMuted} style={{ marginTop: 10 }}>
              {t('feedNoComments')}
            </Txt>
          ) : (
            comments.map((cm) => (
              <View key={cm.id} style={styles.comment}>
                <Avatar uri={fixMediaUrl(cm.user.avatar)} letter={(cm.user.name || '?').charAt(0).toUpperCase()} size={30} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt size={13.5} lineHeight={19}>
                    <Txt font="bodyBold" size={13.5}>{cm.user.name} </Txt>
                    {cm.body}
                  </Txt>
                  {cm.can_delete ? (
                    <Touch accessibilityRole="button" onPress={() => void remove(cm)} style={styles.deleteBtn}>
                      <Trash size={11} color={c.fail} />
                      <Txt font="bodyBold" size={11} color={c.fail}>{t('feedDelete')}</Txt>
                    </Touch>
                  ) : null}
                </View>
              </View>
            ))
          )}
        </ScrollView>

        <View style={[styles.inputRow, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <TextInput
            ref={inputRef}
            value={draft}
            onChangeText={setDraft}
            maxLength={500}
            editable={signedIn}
            placeholder={signedIn ? t('feedCommentPlaceholder') : t('feedCommentSignIn')}
            placeholderTextColor={c.inkFaint}
            style={styles.input}
            testID="post-comment-input"
          />
          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('feedSend')}
            disabled={sending || (signedIn && !draft.trim())}
            onPress={() => void send()}
            style={[styles.send, (sending || (signedIn && !draft.trim())) && { opacity: 0.5 }]}
            testID="post-comment-send"
          >
            {sending ? <ActivityIndicator color={c.onR} /> : <PaperPlaneRight size={18} weight="fill" color={c.onR} />}
          </Touch>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  listing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    padding: 10,
    borderRadius: radius.tile,
    borderWidth: 1,
    borderColor: c.warmline,
    backgroundColor: c.surface,
  },
  picker: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    zIndex: 10,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: c.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.hairline,
    elevation: 4,
    shadowColor: 'black', // a shadow, black in both modes
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  pick: { width: touch, height: touch, borderRadius: touch / 2, alignItems: 'center', justifyContent: 'center' },
  pickOn: { backgroundColor: c.soft },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: c.hairline,
  },
  barBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, height: touch, paddingHorizontal: 8, borderRadius: touch / 2 },
  viewer: { flex: 1, backgroundColor: c.surface },
  viewerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: c.hairline,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  close: { width: touch, height: touch, borderRadius: touch / 2, alignItems: 'center', justifyContent: 'center' },
  comment: { flexDirection: 'row', gap: 10, marginTop: 12 },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4, alignSelf: 'flex-start' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: c.hairline,
  },
  input: {
    flex: 1,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: c.soft,
    color: c.inkStrong,
    fontFamily: 'NotoSans_500Medium',
    fontSize: 14,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.r, alignItems: 'center', justifyContent: 'center' },
});
