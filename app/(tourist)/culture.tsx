import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Body, Card, Photo, Screen, Slab, Touch, Txt } from '@/components';
import { CULTURE_EVENT, CULTURE_TILES } from '@/data/content';
import { isApiEnabled } from '@/api/client';
import { useListings } from '@/data/useListings';
import { useI18n } from '@/i18n';
import { colors, gutter, radius } from '@/theme';

/** 07 · CULTURE & HIGHLIGHTS */
export default function CultureScreen() {
  const router = useRouter();
  const { t } = useI18n();

  // Curated spots and events, straight off the backend — the spots feed keeps the admin's own
  // featured-first ordering, which is the whole point of curating it there.
  const { items: spots, live: spotsLive } = useListings('spot', { limit: 12 });
  const { items: events, live: eventsLive } = useListings('event', { limit: 4 });

  const tiles = spotsLive
    ? spots.slice(0, 6).map((dto) => ({
        id: dto.id,
        title: dto.title,
        meta: dto.location,
        photoLabel: dto.title,
        photo: dto.image || undefined,
      }))
    : isApiEnabled()
      ? []
      // The bundled tiles ship no photo of their own, so they keep the placeholder.
      : CULTURE_TILES.map((tile) => ({ ...tile, photo: undefined as string | undefined }));

  const featured = eventsLive && events[0] ? events[0] : null;
  const event = featured
    ? {
        label: (featured.tags?.[0] ?? 'ON NOW').toUpperCase(),
        title: featured.title,
        meta: featured.location,
      }
    : isApiEnabled() ? null : CULTURE_EVENT;

  // Only a live listing has a detail page — a bundled tile has no id the server knows.
  const open = (id: string) => {
    if (isApiEnabled()) router.push(`/listing/${id}` as never);
  };

  const pairs: (typeof tiles)[number][][] = [];
  for (let i = 0; i < tiles.length; i += 2) {
    pairs.push(tiles.slice(i, i + 2));
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Txt font="displayBlack" size={24} style={{ letterSpacing: -0.5 }}>
          {t('cultureTitle')}
        </Txt>
        <Txt size={12.5} color={colors.textMuted} style={{ marginTop: 3 }}>
          {t('cultureSubtitle')}
        </Txt>
      </View>

      <Body bottomPad={20} contentContainerStyle={{ gap: 12, paddingTop: 14 }}>
        {/* No live event, no invented one. */}
        {event ? (
        <Touch
          accessibilityRole="button"
          accessibilityLabel={event.title}
          onPress={() => featured && open(featured.id)}
          disabled={!featured}
        >
        <View style={styles.event}>
          <Slab color="#FFE3C4" letterSpacing={0.84}>
            {event.label}
          </Slab>
          <Txt
            font="displayBlack"
            size={17.5}
            lineHeight={21}
            color={colors.surface}
            style={{ marginTop: 4 }}
          >
            {event.title}
          </Txt>
          <View style={[styles.rowBetween, { marginTop: 10 }]}>
            <Txt size={11.5} color="#FFE3C4" style={{ flex: 1 }}>
              {event.meta}
            </Txt>
            <View style={styles.whitePill}>
              <Txt font="bodyBold" size={12} color={colors.orange}>
                {t('directions')}
              </Txt>
            </View>
          </View>
        </View>
        </Touch>
        ) : null}

        {pairs.map((pair, i) => (
          <View key={i} style={styles.tileRow}>
            {pair.map((tile) => (
              <Touch
                key={tile.id}
                accessibilityRole="button"
                accessibilityLabel={tile.title}
                onPress={() => open(tile.id)}
                style={{ flex: 1 }}
              >
                <Card style={styles.tile}>
                  <Photo uri={tile.photo} label={tile.photoLabel} height={74} />
                  <View style={styles.tileBody}>
                    <Txt font="bodyBold" size={12.5}>
                      {tile.title}
                    </Txt>
                    <Txt size={11} color={colors.textFaint}>
                      {tile.meta}
                    </Txt>
                  </View>
                </Card>
              </Touch>
            ))}
            {pair.length === 1 ? <View style={{ flex: 1 }} /> : null}
          </View>
        ))}

        <Touch accessibilityRole="button" onPress={() => router.push('/eat')}>
          <Card style={styles.shopRow}>
            <View style={styles.shopIcon}>
              <Txt size={17}>🧶</Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt font="bodyBold" size={13}>
                {t('shopLocal')}
              </Txt>
              <Txt size={11} color={colors.textFaint}>
                {t('shopLocalMeta')}
              </Txt>
            </View>
            <Txt size={16} color={colors.green}>
              →
            </Txt>
          </Card>
        </Touch>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: gutter, paddingTop: 12 },
  event: {
    backgroundColor: colors.orange,
    borderRadius: radius.card,
    paddingHorizontal: 17,
    paddingTop: 15,
    paddingBottom: 15,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  whitePill: {
    backgroundColor: colors.surface,
    borderRadius: radius.chip,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  tileRow: { flexDirection: 'row', gap: 11 },
  tile: { flex: 1, overflow: 'hidden' },
  tileBody: { paddingHorizontal: 12, paddingTop: 9, paddingBottom: 11 },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 15, paddingVertical: 13 },
  shopIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.greenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
