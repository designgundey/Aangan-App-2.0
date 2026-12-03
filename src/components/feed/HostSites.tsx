import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AgText, Box, FONT, Icon, Press, useAg, useAgStyles, type Ag } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { listListings, type HostPostDTO } from '@/api/endpoints';
import type { ListingDTO } from '@/api/types';
import { useI18n, type StringKey } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';

type Host = HostPostDTO['host'];

const BUSINESS_TYPES = new Set(['homestay', 'driver', 'guide', 'cafe', 'shop']);
const SEED_PROVIDER = 'admin-seed-provider';
const TYPE_LABEL: Record<string, StringKey> = {
  homestay: 'fdTypeHomestay', driver: 'fdTypeDriver', cafe: 'fdTypeCafe', shop: 'fdTypeShop', guide: 'fdTypeGuide',
};

/** One entry per live business, from the public listings (the first listing stands for the host). */
export function hostsFromListings(items: ListingDTO[]): Host[] {
  const seen = new Set<string>();
  const out: Host[] = [];
  for (const it of items || []) {
    const id = it?.provider_id;
    if (!id || id === SEED_PROVIDER || !BUSINESS_TYPES.has(String(it.type)) || seen.has(id)) continue;
    seen.add(id);
    out.push({ provider_id: id, name: it.title, type: String(it.type), location: it.location || '', image: it.image || null, verified: !!it.provider_verified });
  }
  return out;
}

/**
 * "Business websites" (website components/feed/HostSites.tsx): every live business once, opening its
 * public page. Hosts who posted come first, then the other live businesses from the listings.
 */
export function HostSites({ posts }: { posts: HostPostDTO[] }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const [listed, setListed] = useState<Host[]>([]);
  useEffect(() => {
    if (!isApiEnabled()) return undefined;
    let live = true;
    listListings({ limit: 50 })
      .then((items) => { if (live) setListed(hostsFromListings(items)); })
      .catch(() => { /* the posters alone still show */ });
    return () => { live = false; };
  }, []);

  const seen = new Set<string>();
  const fromPosts: Host[] = posts
    .filter((p) => !p.hidden && p.host.provider_id && !seen.has(p.host.provider_id) && seen.add(p.host.provider_id))
    .map((p) => p.host);
  const hosts = fromPosts.concat(listed.filter((h) => !seen.has(h.provider_id)));
  if (hosts.length === 0) return null;
  return (
    <Box testID="feed-sites">
      <View style={{ gap: 4 }}>
        <AgText variant="eyebrow">{t('fdLabel')}</AgText>
        <AgText variant="section" accessibilityRole="header">{t('fdSitesTitle')}</AgText>
        <AgText variant="small">{t('fdSitesSub')}</AgText>
      </View>
      <View style={{ gap: 8 }}>
        {hosts.map((h) => (
          <Press key={h.provider_id} accessibilityRole="link" onPress={() => router.push(`/business/${h.provider_id}` as never)} style={styles.site}
            testID={`feed-site-${h.provider_id}`}>
            {h.image ? (
              <Image source={{ uri: fixMediaUrl(h.image) }} style={[styles.img, { backgroundColor: c.blush2 }]} accessibilityIgnoresInvertColors />
            ) : (
              <View style={[styles.img, { backgroundColor: c.blush2, alignItems: 'center', justifyContent: 'center' }]}>
                <AgText style={{ fontFamily: FONT[500], fontSize: 22, lineHeight: 26 }} color={c.r}>{(h.name || '?').trim().charAt(0).toUpperCase()}</AgText>
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <AgText variant="label" numberOfLines={1}>{h.name}</AgText>
              <AgText variant="small" numberOfLines={1} style={{ fontFamily: FONT[500] }}>
                {TYPE_LABEL[h.type] ? t(TYPE_LABEL[h.type]) : h.type}{h.location ? ` · ${h.location}` : ''}
              </AgText>
            </View>
            <Icon name="arrowne" size={18} color={c.inkFaint} />
          </Press>
        ))}
      </View>
    </Box>
  );
}

const makeStyles = ({ c }: Ag) =>
  StyleSheet.create({
    site: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderWidth: 1, borderColor: c.hairline, borderRadius: 14, backgroundColor: c.surface },
    img: { width: 64, height: 64, borderRadius: 10 },
  });
