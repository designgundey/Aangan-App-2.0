import { useFocusEffect, useRouter } from 'expo-router';
import { SealCheck } from 'phosphor-react-native';
import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { isApiEnabled } from '@/api/client';
import { fetchFeed, type HostPostDTO } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { useStore } from '@/state/store';
import { colors, gutter, radius } from '@/theme';

import { useAgo } from '../feed/PostCard';
import { Photo } from '../Photo';
import { Txt } from '../Txt';
import { Card, PrimaryButton, SecondaryButton, Touch } from '../ui';
import { SectionHead } from './Section';

/**
 * "From our hosts" on Home: the newest posts as a sideways rail of small cards, each opening the
 * feed. Renders nothing while there are no posts, so a quiet week leaves no empty section.
 */
export function HostFeedStrip() {
  const router = useRouter();
  const { t } = useI18n();
  const when = useAgo();
  const { state } = useStore();
  const [posts, setPosts] = useState<HostPostDTO[]>([]);
  // A host gets the shortcut to post; the server still decides whether they may.
  const isHost = Boolean(state.provider?.id);

  // Every time Home comes back into view, so a post written a moment ago is already here.
  useFocusEffect(
    useCallback(() => {
      if (!isApiEnabled()) return;
      const controller = new AbortController();
      fetchFeed({ limit: 6 }, controller.signal)
        .then((page) => setPosts(page.posts))
        .catch(() => {});
      return () => controller.abort();
    }, [])
  );

  if (!isApiEnabled()) return null;

  if (posts.length === 0) {
    // Before the first post the section stays, as a way into the feed, so it never looks missing.
    return (
      <View style={{ paddingHorizontal: gutter }}>
        <SectionHead eyebrow={t('feedStripEyebrow')} title={t('feedStripTitle')} seeAll="/feed" />
        <Card style={styles.empty}>
          <Txt size={13} lineHeight={19} color={colors.textMuted}>
            {t('feedStripEmpty')}
          </Txt>
          <View style={styles.emptyActions}>
            {isHost ? (
              <PrimaryButton label={t('feedCompose')} onPress={() => router.push('/feed-compose' as never)} style={{ flex: 1 }} />
            ) : null}
            <SecondaryButton label={t('feedOpen')} onPress={() => router.push('/feed' as never)} style={{ flex: 1 }} />
          </View>
        </Card>
      </View>
    );
  }

  return (
    <View>
      <View style={{ paddingHorizontal: gutter }}>
        <SectionHead eyebrow={t('feedStripEyebrow')} title={t('feedStripTitle')} seeAll="/feed" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {posts.map((p) => {
          const photo = p.photos[0] ? fixMediaUrl(p.photos[0]) : null;
          return (
            <Touch key={p.id} accessibilityRole="button" accessibilityLabel={p.host.name} onPress={() => router.push('/feed' as never)}>
              <Card style={styles.card}>
                {photo ? <Photo uri={photo} height={110} radius={0} /> : null}
                <View style={{ padding: 12 }}>
                  <View style={styles.nameRow}>
                    <Txt font="bodyBold" size={13} numberOfLines={1} style={{ flexShrink: 1 }}>
                      {p.host.name}
                    </Txt>
                    {p.host.verified ? <SealCheck size={13} weight="fill" color={colors.green} /> : null}
                  </View>
                  <Txt size={10.5} color={colors.textFaint}>
                    {when(p.created_at)}
                  </Txt>
                  <Txt size={12.5} lineHeight={18} color={colors.textBody} numberOfLines={photo ? 3 : 8} style={{ marginTop: 6 }}>
                    {p.body}
                  </Txt>
                </View>
              </Card>
            </Touch>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { paddingHorizontal: gutter, gap: 12, paddingTop: 10, paddingBottom: 4 },
  // One height for every card, photo or not, so the rail reads as a tidy row.
  card: { width: 230, height: 250, overflow: 'hidden', borderRadius: radius.card, padding: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  empty: { marginTop: 10, padding: 16 },
  emptyActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
});
