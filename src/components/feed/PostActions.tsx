import { useRouter } from 'expo-router';
import { ChatCircle, Heart, PaperPlaneRight, SealCheck, ShareNetwork, Trash, X } from 'phosphor-react-native';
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

import { isApiEnabled } from '@/api/client';
import {
  addPostComment,
  deletePostComment,
  fetchPostComments,
  setPostLiked,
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
import { fixMediaUrl } from '@/lib/mediaUrl';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

/** The link that opens one post on the website's feed. */
export const postLink = (id: string) => `${WEB_BASE}/feed?post=${encodeURIComponent(id)}`;

/** Like, comment and share under a post, as on the website. Liking and commenting need a sign-in. */
export function PostActionBar({
  post,
  engagement,
  onEngagement,
  onComment,
}: {
  post: HostPostDTO;
  engagement: PostEngagement;
  onEngagement: (e: PostEngagement) => void;
  onComment: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const { state } = useStore();
  const [busy, setBusy] = useState(false);

  const toggleLike = async () => {
    if (!state.signedIn || !isApiEnabled()) {
      router.push('/(onboarding)/login?next=%2Ffeed' as never);
      return;
    }
    const next = !engagement.liked_by_me;
    const before = engagement;
    // Show it straight away; the server's count replaces it a moment later.
    onEngagement({ ...engagement, liked_by_me: next, like_count: Math.max(0, engagement.like_count + (next ? 1 : -1)) });
    setBusy(true);
    try {
      onEngagement(await setPostLiked(post.id, next));
    } catch {
      onEngagement(before);
      toast.error(t('feedLikeFailed'));
    } finally {
      setBusy(false);
    }
  };

  const share = () => {
    void Share.share({ title: post.host.name, message: `${post.host.name}: ${post.body.slice(0, 120)}\n${postLink(post.id)}` });
  };

  return (
    <View style={styles.bar} testID={`post-actions-${post.id}`}>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={t('feedLike')}
        accessibilityState={{ selected: engagement.liked_by_me }}
        disabled={busy}
        onPress={() => void toggleLike()}
        style={styles.barBtn}
        testID={`post-like-${post.id}`}
      >
        <Heart size={21} weight={engagement.liked_by_me ? 'fill' : 'regular'} color={engagement.liked_by_me ? colors.danger : colors.ink} />
        {engagement.like_count ? <Txt font="bodyBold" size={13}>{engagement.like_count}</Txt> : null}
      </Touch>
      <Touch accessibilityRole="button" accessibilityLabel={t('feedComment')} onPress={onComment} style={styles.barBtn} testID={`post-comment-${post.id}`}>
        <ChatCircle size={21} color={colors.ink} />
        {engagement.comment_count ? <Txt font="bodyBold" size={13}>{engagement.comment_count}</Txt> : null}
      </Touch>
      <Touch accessibilityRole="button" accessibilityLabel={t('feedShare')} onPress={share} style={[styles.barBtn, { marginLeft: 'auto' }]} testID={`post-share-${post.id}`}>
        <ShareNetwork size={21} color={colors.ink} />
      </Touch>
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
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { state } = useStore();
  const signedIn = state.signedIn && isApiEnabled();
  const [comments, setComments] = useState<PostCommentDTO[] | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const photos = (post.photos ?? []).map((p) => fixMediaUrl(p) ?? p);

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
              {post.host.verified ? <SealCheck size={14} weight="fill" color={colors.green} /> : null}
            </View>
            <Txt size={11} color={colors.textMuted} numberOfLines={1}>
              {post.host.location}
            </Txt>
          </View>
          <Touch accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close} testID="post-viewer-close">
            <X size={20} color={colors.ink} />
          </Touch>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <Txt size={15} lineHeight={23} color={colors.textBody}>
            {post.body}
          </Txt>
          {photos.map((src, i) => (
            <Photo key={src + i} uri={src} height={300} radius={radius.tile} style={{ marginTop: 10 }} label={t('feedPhotoAlt', { name: post.host.name })} />
          ))}

          <PostActionBar post={post} engagement={engagement} onEngagement={onEngagement} onComment={() => inputRef.current?.focus()} />

          <Txt font="bodyBold" size={11} color={colors.textMuted} style={{ marginTop: 14, letterSpacing: 1 }}>
            {t('feedComments').toUpperCase()}
          </Txt>
          {comments === null ? (
            <ActivityIndicator color={colors.green} style={{ marginTop: 16 }} />
          ) : comments.length === 0 ? (
            <Txt size={13} color={colors.textMuted} style={{ marginTop: 10 }}>
              {t('feedNoComments')}
            </Txt>
          ) : (
            comments.map((c) => (
              <View key={c.id} style={styles.comment}>
                <Avatar uri={fixMediaUrl(c.user.avatar)} letter={(c.user.name || '?').charAt(0).toUpperCase()} size={30} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt size={13.5} lineHeight={19}>
                    <Txt font="bodyBold" size={13.5}>{c.user.name} </Txt>
                    {c.body}
                  </Txt>
                  {c.can_delete ? (
                    <Touch accessibilityRole="button" onPress={() => void remove(c)} style={styles.deleteBtn}>
                      <Trash size={11} color={colors.danger} />
                      <Txt font="bodyBold" size={11} color={colors.danger}>{t('feedDelete')}</Txt>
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
            placeholderTextColor={colors.textFaint}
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
            {sending ? <ActivityIndicator color="#FFFFFF" /> : <PaperPlaneRight size={18} weight="fill" color="#FFFFFF" />}
          </Touch>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  barBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 38, paddingHorizontal: 8, borderRadius: 19 },
  viewer: { flex: 1, backgroundColor: colors.surface },
  viewerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  close: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  comment: { flexDirection: 'row', gap: 10, marginTop: 12 },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4, alignSelf: 'flex-start' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: colors.mist,
    color: colors.text,
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.button, alignItems: 'center', justifyContent: 'center' },
});
