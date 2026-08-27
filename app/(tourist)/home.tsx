import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  Body,
  Card,
  Chip,
  ConnectionBanner,
  FilterPill,
  HomeHeaderActions,
  Photo,
  Rating,
  Screen,
  SearchWidget,
  Slab,
  Tag,
  Touch,
  Txt,
} from '@/components';
import { isApiEnabled } from '@/api/client';
import { STAYS } from '@/data/content';
import { defaultQuery, toSearchParams } from '@/data/search';
import { useListings } from '@/data/useListings';
import { useStays } from '@/data/useStays';
import { useWeather, weatherIcon } from '@/data/useWeather';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, gutter, radius, shadow, useLayout } from '@/theme';

/** 01 · HOME / DISCOVER */
export default function HomeScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { state } = useStore();
  const { isWide } = useLayout();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState(defaultQuery);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return t('greetMorning');
    if (h < 17) return t('greetAfternoon');
    return t('greetEvening');
  }, [t]);

  /**
   * The card at the top of the app.
   *
   * It used to be `STAYS.find(s => s.featured)` unconditionally — a bundled fixture, shown even
   * against a healthy backend, linking to an id the server 404s on. And the failure was silent:
   * useStay seeds itself from the same array by id, so the dead link opened a complete detail
   * page and a traveller could walk it to checkout before anything complained. Live inventory
   * now leads; the fixture is the fallback for the no-server demo, where the connection banner
   * is already saying so.
   */
  const { stays: liveStays } = useStays();
  const featured = liveStays[0] ?? (isApiEnabled() ? undefined : STAYS[0]);

  /**
   * The promo block below used to be four fixed strings, and every one of them asserted
   * something untrue against a live catalogue: "12 open now" over four cafés, a guided walk at
   * "Sat 6 AM · ₹350" that does not exist and whose button routed to a Nature tab deliberately
   * showing no walks, a toy-train price nothing sells, and a spotlight month that was right in
   * April only. `SEED_STATE` already gated the demo bookings and the demo user; this copy was
   * never gated with them.
   *
   * They are now driven by the same live listings the destinations show, and each one omits
   * itself rather than guessing when there is a backend and nothing to say.
   */
  const { items: liveSpecies, live: speciesLive } = useListings('biodiversity', { limit: 1 });
  const { items: liveCafes, live: cafesLive } = useListings('cafe', { limit: 24 });
  const { items: liveSpots } = useListings('spot', { limit: 1 });
  const spotlight = speciesLive ? liveSpecies[0] : undefined;
  const showSeedPromo = !isApiEnabled();
  const firstName = state.user.name.split(' ')[0];

  // Real conditions when there is a server; the string-table line as a fallback.
  const { data: conditions } = useWeather();
  const weatherLine = conditions
    ? `${conditions.name} · ${conditions.condition} ${weatherIcon(
        conditions.kanchenjungaIndex
      )} ${conditions.temp}°`
    : t('homeWeather');

  const filters = [
    { id: 'all', label: t('filterAll') },
    { id: 'stays', label: `🏠 ${t('navStays')}`, route: '/stays' as const },
    { id: 'rides', label: `🚕 ${t('navRides')}`, route: '/(tourist)/rides' as const },
    { id: 'eat', label: `☕ ${t('filterEat')}`, route: '/eat' as const },
    { id: 'nature', label: `🌿 ${t('navNature')}`, route: '/(tourist)/nature' as const },
  ];

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Txt size={13} color={colors.textMuted}>
              {greeting} {firstName} 👋
            </Txt>
            <Txt font="displayBlack" size={25} lineHeight={28} style={{ letterSpacing: -0.5 }}>
              {weatherLine}
            </Txt>
          </View>
          {/* The web header already carries these destinations. */}
          {isWide ? null : <HomeHeaderActions />}
        </View>

        <View style={{ marginTop: 14 }}>
          <SearchWidget
            query={query}
            onSearch={(next) => {
              setQuery(next);
              router.push(`/stays?${toSearchParams(next)}` as never);
            }}
          />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
        style={styles.filterRow}
      >
        {filters.map((f) => (
          <FilterPill
            key={f.id}
            label={f.label}
            active={filter === f.id}
            onPress={() => {
              setFilter(f.id);
              if (f.route) router.push(f.route);
            }}
          />
        ))}
      </ScrollView>

      <Body bottomPad={20} contentContainerStyle={{ gap: 12, paddingTop: 10 }}>
        {/* Says whether any of this is real. Renders nothing when the backend is healthy. */}
        <ConnectionBanner />

        {/* Featured stay — omitted rather than faked when there is nothing live to show. */}
        {featured ? (
        <Touch
          accessibilityRole="button"
          accessibilityLabel={featured.name}
          onPress={() => router.push(`/stay/${featured.id}?${toSearchParams(query)}` as never)}
        >
          <Card style={[styles.featured, shadow.card]}>
            <View>
              <Photo uri={featured.photo} label={featured.photoLabel} height={128} />
              {featured.badge ? <Tag label={featured.badge} style={styles.featuredTag} /> : null}
            </View>
            <View style={styles.featuredBody}>
              <View style={styles.rowBetween}>
                <Txt font="displayBold" size={16.5} style={{ flex: 1 }} numberOfLines={1}>
                  {featured.name}
                </Txt>
                <Rating value={featured.rating} newLabel={t('ratingNew')} />
              </View>
              <Txt size={12.5} color={colors.textMuted} style={{ marginTop: 2 }}>
                {featured.area} · ₹{featured.pricePerNight.toLocaleString('en-IN')}
                {t('perNight')}
              </Txt>
              <View style={styles.chipRow}>
                {featured.chips.slice(1, 3).map((c) => (
                  <Chip key={c} label={c} />
                ))}
              </View>
            </View>
          </Card>
        </Touch>
        ) : null}

        {/* Biodiversity spotlight — a real species listing, or nothing. */}
        {spotlight ? (
          <Touch
            accessibilityRole="button"
            accessibilityLabel={spotlight.title}
            onPress={() => router.push(`/listing/${spotlight.id}` as never)}
          >
            <View style={styles.spotlight}>
              <Slab color={colors.sage} letterSpacing={1.05}>
                {t('spotlightLabel')}
              </Slab>
              <Txt
                font="displayBlack"
                size={18.5}
                lineHeight={22}
                color={colors.cream}
                style={{ marginTop: 5 }}
              >
                {spotlight.title}
              </Txt>
              <View style={[styles.rowBetween, { marginTop: 10 }]}>
                <Txt size={12} color={colors.textOnDarkMuted} style={{ flex: 1 }} numberOfLines={1}>
                  {spotlight.location}
                </Txt>
                <View style={styles.limePill}>
                  <Txt font="bodyBold" size={12.5} color={colors.limeInk}>
                    {t('spotlightOpen')}
                  </Txt>
                </View>
              </View>
            </View>
          </Touch>
        ) : showSeedPromo ? (
          <View style={styles.spotlight}>
            <Slab color={colors.sage} letterSpacing={1.05}>
              {t('spotlightLabel')}
            </Slab>
            <Txt
              font="displayBlack"
              size={18.5}
              lineHeight={22}
              color={colors.cream}
              style={{ marginTop: 5 }}
            >
              {t('spotlightTitle')}
            </Txt>
            <View style={[styles.rowBetween, { marginTop: 10 }]}>
              <Txt size={12} color={colors.textOnDarkMuted} style={{ flex: 1 }}>
                {t('spotlightMeta')}
              </Txt>
              <Touch
                accessibilityRole="button"
                onPress={() => router.push('/(tourist)/nature')}
                style={styles.limePill}
              >
                <Txt font="bodyBold" size={12.5} color={colors.limeInk}>
                  {t('spotlightCta')}
                </Txt>
              </Touch>
            </View>
          </View>
        ) : null}

        {/* Two quick tiles. Each carries a real photo and a count it can stand behind. */}
        <View style={styles.tileRow}>
          <Touch
            style={{ flex: 1 }}
            accessibilityRole="button"
            onPress={() => router.push('/(tourist)/culture')}
          >
            <Card style={styles.tile}>
              <Photo uri={liveSpots[0]?.image} label="toy train" height={50} radius={12} />
              <Txt font="bodyBold" size={13} style={{ marginTop: 8 }}>
                {t('toyTrainTitle')}
              </Txt>
              {/* The "from ₹1,000" that used to sit here priced a ride nothing in the
                  catalogue sells. Kept for the no-server demo, omitted against a backend. */}
              {showSeedPromo ? (
                <Txt size={11.5} color={colors.textFaint}>
                  {t('toyTrainMeta')}
                </Txt>
              ) : null}
            </Card>
          </Touch>
          <Touch style={{ flex: 1 }} accessibilityRole="button" onPress={() => router.push('/eat')}>
            <Card style={styles.tile}>
              <Photo uri={liveCafes[0]?.image} label="café" height={50} radius={12} />
              <Txt font="bodyBold" size={13} style={{ marginTop: 8 }}>
                {t('cafesTitle')}
              </Txt>
              {cafesLive ? (
                <Txt size={11.5} color={colors.textFaint}>
                  {liveCafes.length} {t('cafesListed')}
                </Txt>
              ) : showSeedPromo ? (
                <Txt size={11.5} color={colors.textFaint}>
                  {t('cafesMeta')}
                </Txt>
              ) : null}
            </Card>
          </Touch>
        </View>

        {/* Pass nudge — only until the user has one */}
        {!state.hasPass ? (
          <Touch accessibilityRole="button" onPress={() => router.push('/pass')}>
            <View style={styles.passNudge}>
              <Txt size={20}>🎟</Txt>
              <View style={{ flex: 1 }}>
                <Txt font="bodyBold" size={13} color={colors.green}>
                  {t('passTitlePre')} {t('passTitlePrice')}
                </Txt>
                <Txt size={11.5} color={colors.textBody} style={{ marginTop: 1 }}>
                  {t('passBrowseFree')}
                </Txt>
              </View>
              <Txt font="bodyBold" size={16} color={colors.green}>
                →
              </Txt>
            </View>
          </Touch>
        ) : null}
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: gutter, paddingTop: 12, width: '100%', maxWidth: 1180, alignSelf: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  filterRow: { flexGrow: 0 },
  filters: { paddingHorizontal: gutter, paddingTop: 12, paddingBottom: 4, gap: 8 },
  featured: { overflow: 'hidden' },
  featuredTag: { position: 'absolute', top: 10, left: 12 },
  featuredBody: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 13 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chipRow: { flexDirection: 'row', gap: 7, marginTop: 8, flexWrap: 'wrap' },
  spotlight: {
    backgroundColor: colors.green,
    borderRadius: radius.card,
    paddingHorizontal: 18,
    paddingTop: 15,
    paddingBottom: 14,
  },
  limePill: {
    backgroundColor: colors.lime,
    borderRadius: radius.chip,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  tileRow: { flexDirection: 'row', gap: 12 },
  tile: { padding: 12 },
  passNudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.greenTint,
    borderRadius: radius.cardSm,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
});
