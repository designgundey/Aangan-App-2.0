import { useRouter } from 'expo-router';
import { PencilSimple, SealCheck, Trash } from 'phosphor-react-native';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type Ag, FONT, Icon, useAg, useAgStyles } from '@/ag';
import type { HostPostDTO, PostEngagement } from '@/api/endpoints';
import { PostActionBar, PostViewer } from '@/components/feed/PostActions';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/ui';
import { Photo } from '@/components/Photo';
import { Txt } from '@/components/Txt';
import { Touch } from '@/components/ui';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { ago } from '@/lib/timeAgo';
import { radius } from '@/theme';

/** The post's kind as its tag (website PostCard: update, offer, event, photo). */
const KIND_LABEL: Record<string, StringKey> = {
  update: 'fpKindUpdate',
  offer: 'fpKindOffer',
  event: 'fpKindEvent',
  photo: 'fpKindPhoto',
};

const TYPE_LABEL: Record<string, StringKey> = {
  homestay: 'feedTypeHomestay',
  driver: 'feedTypeDriver',
  cafe: 'feedTypeCafe',
  shop: 'feedTypeShop',
};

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

/**
 * One post in the host feed (website components/feed/PostCard.tsx): the host's business (with a
 * verified mark, linking to the business), its kind as a tag (update, offer, event, photo), when,
 * the words, up to four photos, the listing it is about, then the action bar. Readers get Report in
 * the action bar; the author gets Edit and Delete.
 */
export function PostCard({
  post,
  isMine,
  ownBusiness,
  canReport,
  onReport,
  onEdit,
  onDelete,
  autoOpen = false,
}: {
  post: HostPostDTO;
  isMine?: boolean;
  /** The viewer's own business post, seen from the traveller side: tagged, not editable here. */
  ownBusiness?: boolean;
  canReport?: boolean;
  onReport?: (post: HostPostDTO) => void;
  onEdit?: (post: HostPostDTO) => void;
  onDelete?: (post: HostPostDTO) => void;
  /** Open the full post straight away (a shared /feed?post= link). */
  autoOpen?: boolean;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const { t } = useI18n();
  const when = useAgo();
  const long = post.body.length > 320;
  const text = long ? `${post.body.slice(0, 300).trimEnd()}…` : post.body;
  const [engagement, setEngagement] = useState<PostEngagement>({
    like_count: post.like_count ?? 0,
    comment_count: post.comment_count ?? 0,
    liked_by_me: !!post.liked_by_me,
    reactions: post.reactions,
    my_reaction: post.my_reaction ?? null,
  });
  // Tapping the post opens the whole post with its comments, not only its photo.
  const [open, setOpen] = useState<false | 'post' | 'comment'>(autoOpen ? 'post' : false);
  const photos = (post.photos ?? []).map((p) => fixMediaUrl(p) ?? p);
  const typeKey = TYPE_LABEL[post.host.type];
  const kindKey = post.kind ? KIND_LABEL[post.kind] : undefined;
  const kindLabel = post.kind ? (kindKey ? t(kindKey) : post.kind.charAt(0).toUpperCase() + post.kind.slice(1)) : null;

  const openListing = () => {
    if (!post.listing) return;
    router.push((post.listing.type === 'homestay' ? `/stay/${post.listing.id}` : `/listing/${post.listing.id}`) as never);
  };

  return (
    <Card style={styles.card}>
      {post.hidden ? (
        <View style={styles.hidden}>
          <Txt font="bodyBold" size={11.5} color={c.fail}>
            {t('feedHiddenNotice')}
            {post.hidden_reason ? `: ${post.hidden_reason}` : ''}
          </Txt>
        </View>
      ) : null}

      <View style={styles.head}>
        <Touch accessibilityRole="link" accessibilityLabel={post.host.name} onPress={() => router.push(`/business/${post.host.provider_id}` as never)}
          style={styles.hostLink} testID={`post-host-${post.id}`}>
        <Avatar uri={fixMediaUrl(post.host.image)} letter={(post.host.name || '?').charAt(0).toUpperCase()} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.nameRow}>
            <Txt font="bodyBold" size={13.5} numberOfLines={1} style={{ flexShrink: 1 }}>
              {post.host.name}
            </Txt>
            {post.host.verified ? (
              <View accessible accessibilityLabel={t('feedVerifiedHost')}>
                <SealCheck size={14} weight="fill" color={c.r} />
              </View>
            ) : null}
          </View>
          <View style={styles.metaRow}>
            {kindLabel ? (
              <View style={[styles.kind, { backgroundColor: c.rTint }]} testID={`post-kind-${post.id}`}>
                <Txt size={12} lineHeight={18} color={c.r} style={{ fontFamily: FONT[500], letterSpacing: 0.3 }}>{kindLabel}</Txt>
              </View>
            ) : null}
            <Txt size={11} color={c.inkMuted} numberOfLines={1} style={{ flexShrink: 1 }}>
              {typeKey ? t(typeKey) : post.host.type} · {post.host.location} · {when(post.created_at)}
            </Txt>
          </View>
        </View>
        {!isMine && !ownBusiness ? <Icon name="arrowne" size={18} color={c.r} /> : null}
        </Touch>
        {isMine ? (
          <View style={styles.actions}>
            <Touch accessibilityRole="button" accessibilityLabel={t('feedEdit')} hitSlop={8} onPress={() => onEdit?.(post)} style={styles.iconBtn}>
              <PencilSimple size={16} color={c.inkStrong} />
            </Touch>
            <Touch accessibilityRole="button" accessibilityLabel={t('feedDelete')} hitSlop={8} onPress={() => onDelete?.(post)} style={styles.iconBtn}>
              <Trash size={16} color={c.fail} />
            </Touch>
          </View>
        ) : ownBusiness ? (
          <View style={styles.ownTag} testID={`post-own-${post.id}`}>
            <Txt font="bodyBold" size={11} color={c.r}>
              {t('feedYourBusiness')}
            </Txt>
          </View>
        ) : null}
      </View>

      <Touch accessibilityRole="button" accessibilityLabel={t('feedReadMore')} onPress={() => setOpen('post')} testID={`post-open-${post.id}`}>
        <Txt size={14} lineHeight={21} color={c.ink7} style={{ marginTop: 10 }}>
          {text}
        </Txt>
        {long ? (
          <Txt font="bodyBold" size={13} color={c.r} style={{ marginTop: 4 }}>
            {t('feedReadMore')}
          </Txt>
        ) : null}

        {photos.length === 1 ? (
          <Photo uri={photos[0]} height={220} radius={radius.tile} style={{ marginTop: 10 }} label={t('feedPhotoAlt', { name: post.host.name })} />
        ) : photos.length > 1 ? (
          <View style={styles.grid}>
            {photos.map((src, i) => (
              <Photo key={src + i} uri={src} width="49%" height={130} radius={radius.tile} label={t('feedPhotoAlt', { name: post.host.name })} />
            ))}
          </View>
        ) : null}
      </Touch>

      {post.listing ? (
        <Touch accessibilityRole="link" accessibilityLabel={post.listing.title} onPress={openListing} style={styles.listing}>
          <Photo uri={fixMediaUrl(post.listing.image) ?? ''} width={44} height={44} radius={10} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt size={10} color={c.inkFaint} style={{ letterSpacing: 0.8 }}>
              {t('feedAboutListing').toUpperCase()}
            </Txt>
            <Txt font="bodyBold" size={13} numberOfLines={1}>
              {post.listing.title}
            </Txt>
          </View>
        </Touch>
      ) : null}

      {!post.hidden ? (
        <PostActionBar post={post} engagement={engagement} onEngagement={setEngagement} onComment={() => setOpen('comment')}
          onReport={canReport && !isMine ? () => onReport?.(post) : undefined} />
      ) : null}
      {open ? (
        <PostViewer
          post={post}
          engagement={engagement}
          onEngagement={setEngagement}
          focusComment={open === 'comment'}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </Card>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: { padding: 14 },
  hidden: {
    backgroundColor: c.failBg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 10,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hostLink: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 },
  kind: { paddingHorizontal: 8, borderRadius: 8 },
  ownTag: { borderRadius: 999, backgroundColor: c.soft, paddingHorizontal: 10, paddingVertical: 4 },
  actions: { flexDirection: 'row', gap: 4 },
  iconBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 6, marginTop: 10 },
  listing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    padding: 8,
    borderRadius: radius.tile,
    borderWidth: 1,
    borderColor: c.hairline,
  },
});
