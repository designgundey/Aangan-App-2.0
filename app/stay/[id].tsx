import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import {
  Card,
  Chip,
  Monogram,
  Photo,
  PrimaryButton,
  RateCard,
  Screen,
  ScreenHeader,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { AMENITIES } from '@/data/content';
import { useReviews } from '@/data/useReviews';
import { useStay } from '@/data/useStays';
import {
  formatDateLong,
  inr,
  leadRate,
  nightsBetween,
  quote,
  ratesFor,
  toSearchParams,
  queryFromParams,
} from '@/data/search';
import { ApiError } from '@/api/client';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, gutter, radius, useLayout } from '@/theme';

/** 02 · HOMESTAY DETAIL — with rate selection */
export default function StayDetail() {
  const params = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { state, toggleSaved, usingApi } = useStore();
  const { isDesktop } = useLayout();
  // Saving lives on the server now, so the heart reflects the account rather than this screen.
  const saved = state.savedIds.includes(params.id);
  const { reviews, summary } = useReviews(params.id);

  const { stay, loading, error } = useStay(params.id);
  const query = useMemo(() => queryFromParams(params), [params]);
  const nights = nightsBetween(query.checkIn, query.checkOut);

  // Null until the guest picks; the lead rate stands in meanwhile, so the
  // selection survives the listing arriving asynchronously.
  const [rateId, setRateId] = useState<string | null>(null);

  /**
   * Saving is gated behind the support fee and behind having an account, exactly like booking.
   * Rather than let the heart fail silently, route to whichever of the two is missing.
   */
  const onToggleSave = () => {
    const here = `/stay/${params.id}`;
    if (usingApi && !state.signedIn) {
      router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}`);
      return;
    }
    void toggleSaved(params.id).catch((err) => {
      if (err instanceof ApiError && err.isSupportRequired) {
        router.push(`/pass?next=${encodeURIComponent(here)}`);
      }
      // Any other failure has already rolled the heart back — nothing more to say here.
    });
  };

  if (loading && !stay) {
    return (
      <Screen>
        <ScreenHeader />
        <View style={styles.centre}>
          <ActivityIndicator color={colors.green} />
        </View>
      </Screen>
    );
  }

  if (!stay) {
    return (
      <Screen>
        <ScreenHeader />
        <View style={styles.centre}>
          <Txt font="displayBold" size={16} center>
            {t('stayUnavailableTitle')}
          </Txt>
          <Txt size={12.5} color={colors.textMuted} center style={{ marginTop: 6 }}>
            {error ?? t('stayUnavailableBody')}
          </Txt>
          <PrimaryButton
            label={t('navStays')}
            onPress={() => router.replace('/(tourist)/stays')}
            style={{ marginTop: 16, paddingHorizontal: 26 }}
          />
        </View>
      </Screen>
    );
  }

  // Rates that can hold the party come first; the rest are shown greyed-out
  // rather than hidden, so a guest can see what a smaller party would unlock.
  const bookable = ratesFor(stay, query);
  const pool = bookable.length ? bookable : stay.rates;
  const sorted = [...pool].sort((a, b) => a.pricePerNight - b.pricePerNight);

  const rate =
    sorted.find((r) => r.id === rateId) ??
    sorted.find((r) => r.id === leadRate(stay, query)?.id) ??
    sorted[0];
  const fare = quote({ rate, nights, rooms: query.rooms, hasPass: state.hasPass });

  const goBook = () =>
    router.push(`/book/${stay.id}?rate=${rate.id}&${toSearchParams(query)}` as never);

  const amenityRows = AMENITIES.filter((a) => stay.amenities.includes(a.id));

  /* ── Shared blocks ─────────────────────────────────────────────────────── */

  const overview = (
    <>
      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Txt font="displayBlack" size={22} lineHeight={25} style={{ letterSpacing: -0.3 }}>
            {stay.name}
          </Txt>
          <Txt size={12.5} color={colors.textMuted} style={{ marginTop: 4 }}>
            {stay.area.split(' · ')[0]} · {stay.hostMeta}
          </Txt>
        </View>
        <View style={styles.ratingBlock}>
          <Txt font="bodyBold" size={15} color={colors.green}>
            ★ {stay.rating}
          </Txt>
          <Txt size={11} color={colors.textFaint}>
            {stay.reviews} {t('reviews')}
          </Txt>
        </View>
      </View>

      <View style={styles.chipRow}>
        {stay.chips.map((c) => (
          <Chip key={c} label={c} />
        ))}
      </View>

      <Txt size={13} lineHeight={21} color={colors.textBody} style={{ marginTop: 12 }}>
        {stay.description}
      </Txt>

      <Slab style={{ marginTop: 20, marginBottom: 9 }}>{t('amenitiesTitle')}</Slab>
      <View style={styles.amenityGrid}>
        {amenityRows.map((a) => (
          <View key={a.id} style={styles.amenity}>
            <Txt size={14}>{a.icon}</Txt>
            <Txt size={12.5} color={colors.textBody}>
              {a.label}
            </Txt>
          </View>
        ))}
      </View>

      {/* What guests actually wrote. The star average above was already live; this is the text. */}
      {reviews.length > 0 ? (
        <View style={styles.reviews}>
          <Slab size={10} letterSpacing={0.8}>
            {t('reviews')}
          </Slab>
          {reviews.slice(0, 3).map((r) => (
            <Card key={r.id} style={styles.reviewCard}>
              <View style={styles.reviewTop}>
                <Txt font="bodyBold" size={13} style={{ flex: 1 }}>
                  {r.author_name || t('reviewAnonymous')}
                </Txt>
                <Txt font="bodyBold" size={12.5} color={colors.green}>
                  ★ {r.rating}
                </Txt>
              </View>
              {r.comment ? (
                <Txt size={12.5} lineHeight={19} color={colors.textBody} style={{ marginTop: 5 }}>
                  {r.comment}
                </Txt>
              ) : null}
            </Card>
          ))}
          {summary && summary.count > 3 ? (
            <Txt size={11.5} color={colors.textFaint}>
              {t('reviewsMore', { count: summary.count - 3 })}
            </Txt>
          ) : null}
        </View>
      ) : null}

      <Card style={styles.hostCard}>
        <Monogram
          letter={stay.hostMonogram}
          size={42}
          corner={14}
          fontSize={15}
          background={colors.orange}
          color="#FFFFFF"
        />
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={13.5}>
            {stay.hostName}
          </Txt>
          <Txt size={11.5} color={colors.textFaint}>
            {t('verifiedHost')}
          </Txt>
        </View>
        <View style={styles.chatBtn}>
          <Txt font="bodyBold" size={12.5} color={colors.green}>
            {t('chat')}
          </Txt>
        </View>
      </Card>
    </>
  );

  const rateList = (
    <>
      <Slab style={{ marginBottom: 4 }}>{t('chooseRate')}</Slab>
      <Txt size={12} color={colors.textFaint} style={{ marginBottom: 11 }}>
        {formatDateLong(query.checkIn)} – {formatDateLong(query.checkOut)} ·{' '}
        {t('nightsRooms', { nights, rooms: query.rooms })}
      </Txt>
      <View style={{ gap: 10 }}>
        {sorted.map((r) => (
          <RateCard
            key={r.id}
            rate={r}
            nights={nights}
            rooms={query.rooms}
            hasPass={state.hasPass}
            selected={r.id === rate.id}
            onSelect={() => setRateId(r.id)}
          />
        ))}
      </View>
      {bookable.length === 0 ? (
        <Txt size={12} color={colors.danger} style={{ marginTop: 10 }}>
          {t('noRateForParty')}
        </Txt>
      ) : null}
      {stay.derivedRates ? (
        <Txt size={11} color={colors.textFaint} style={{ marginTop: 10 }}>
          {t('derivedRatesNote')}
        </Txt>
      ) : null}
    </>
  );

  /* ── Desktop: gallery + content left, sticky booking card right ────────── */

  if (isDesktop) {
    return (
      <Screen>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.wideScroll}>
          <View style={styles.wideInner}>
            <View style={styles.gallery}>
              <Photo uri={stay.photo} label={stay.heroLabel} height={340} radius={radius.card} style={{ flex: 2 }} />
              <View style={styles.galleryCol}>
                <Photo uri={stay.photo} label={stay.photoLabel} height={162} radius={radius.cardSm} />
                <Photo label="room photo" height={162} radius={radius.cardSm} />
              </View>
            </View>

            <View style={styles.wideSplit}>
              <View style={styles.wideMain}>
                {overview}
                <View style={{ marginTop: 26 }}>{rateList}</View>
              </View>

              <View style={styles.bookCol}>
                <Card style={styles.bookCard}>
                  <Slab size={9.5}>{t('yourStay')}</Slab>
                  <Txt font="bodyBold" size={13.5} style={{ marginTop: 4 }}>
                    {formatDateLong(query.checkIn)} – {formatDateLong(query.checkOut)}
                  </Txt>
                  <Txt size={11.5} color={colors.textFaint}>
                    {t('nightsRooms', { nights, rooms: query.rooms })} · {query.adults}{' '}
                    {t('adults').toLowerCase()}
                  </Txt>

                  <View style={styles.bookDivider} />

                  <Txt font="bodyBold" size={13}>
                    {rate.room}
                  </Txt>
                  <Txt size={11.5} color={colors.textMuted}>
                    {rate.plan}
                  </Txt>

                  <View style={styles.bookRow}>
                    <Txt size={12.5} color={colors.textBody}>
                      {inr(rate.pricePerNight)} × {nights} × {query.rooms}
                    </Txt>
                    <Txt font="bodyBold" size={12.5}>
                      {inr(fare.base)}
                    </Txt>
                  </View>
                  {fare.roomDiscount > 0 ? (
                    <View style={styles.bookRow}>
                      <Txt size={12.5} color={colors.green}>
                        {t('passDiscount')}
                      </Txt>
                      <Txt font="bodyBold" size={12.5} color={colors.green}>
                        −{inr(fare.roomDiscount)}
                      </Txt>
                    </View>
                  ) : null}
                  <View style={styles.bookRow}>
                    <Txt size={12.5} color={colors.textBody}>
                      {t('taxesAndFees')}
                    </Txt>
                    <Txt font="bodyBold" size={12.5}>
                      {inr(fare.taxes + fare.serviceFee)}
                    </Txt>
                  </View>

                  <View style={styles.bookDivider} />

                  <View style={styles.bookRow}>
                    <Txt font="displayBold" size={14}>
                      {t('total')}
                    </Txt>
                    <Txt font="displayBlack" size={19} color={colors.green}>
                      {inr(fare.total)}
                    </Txt>
                  </View>

                  <PrimaryButton
                    label={rate.instant ? t('ctaBookNow') : t('ctaRequestBook')}
                    onPress={goBook}
                    style={{ marginTop: 14 }}
                    haptic="medium"
                  />
                  <Txt size={11} color={colors.textFaint} center style={{ marginTop: 8 }}>
                    {rate.freeCancelHours > 0
                      ? t('freeCancelUntil', { hours: rate.freeCancelHours })
                      : t('nonRefundableNote')}
                  </Txt>
                </Card>
              </View>
            </View>
          </View>
        </ScrollView>
      </Screen>
    );
  }

  /* ── Phone: hero, content, sticky footer ───────────────────────────────── */

  return (
    <Screen edges="none">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
        <View>
          <Photo uri={stay.photo} label={stay.heroLabel} height={280} />
          <Touch
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tourist)/stays'))}
            style={[styles.heroBtn, { left: 18 }]}
          >
            <Txt size={16}>←</Txt>
          </Touch>
          <Touch
            accessibilityRole="button"
            accessibilityState={{ selected: saved }}
            accessibilityLabel={saved ? t('unsaveStay') : t('saveStay')}
            onPress={onToggleSave}
            style={[styles.heroBtn, { right: 18 }]}
          >
            <Txt size={15} color={saved ? colors.orange : colors.text}>
              {saved ? '♥' : '♡'}
            </Txt>
          </Touch>
          <View style={styles.counter}>
            <Txt font="bodySemi" size={11} color={colors.surface}>
              1 / {stay.photoCount}
            </Txt>
          </View>
        </View>

        <View style={styles.body}>
          {overview}
          <View style={{ marginTop: 24 }}>{rateList}</View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={{ flex: 1 }}>
          <Txt font="displayBlack" size={19}>
            {inr(fare.total)}
          </Txt>
          <Txt size={10.5} color={colors.textFaint}>
            {t('nightsRooms', { nights, rooms: query.rooms })} · {t('inclTaxes')}
          </Txt>
        </View>
        <PrimaryButton
          label={rate.instant ? t('ctaBookNow') : t('ctaRequestBook')}
          style={{ flex: 1.2 }}
          onPress={goBook}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroBtn: {
    position: 'absolute',
    top: 56,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counter: {
    position: 'absolute',
    bottom: 14,
    right: 18,
    backgroundColor: 'rgba(23,33,27,0.8)',
    borderRadius: radius.chip,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  body: { paddingHorizontal: gutter, paddingTop: 18 },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  ratingBlock: { alignItems: 'flex-end' },
  reviews: { marginTop: 18, gap: 8 },
  reviewCard: { paddingHorizontal: 14, paddingVertical: 12 },
  reviewTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  chipRow: { flexDirection: 'row', gap: 7, marginTop: 12, flexWrap: 'wrap' },
  amenityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  amenity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.chip,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  hostCard: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  chatBtn: {
    borderWidth: 1.5,
    borderColor: colors.green,
    borderRadius: radius.chip,
    paddingHorizontal: 15,
    paddingVertical: 8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: gutter,
    paddingTop: 14,
    paddingBottom: 30,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  /* desktop */
  wideScroll: { paddingVertical: 24, paddingHorizontal: 40 },
  wideInner: { width: '100%', maxWidth: 1180, alignSelf: 'center' },
  gallery: { flexDirection: 'row', gap: 12, height: 340 },
  galleryCol: { flex: 1, gap: 12 },
  wideSplit: { flexDirection: 'row', gap: 32, marginTop: 26, alignItems: 'flex-start' },
  wideMain: { flex: 1, minWidth: 0 },
  bookCol: { width: 330 },
  bookCard: { padding: 20 },
  bookDivider: { height: 1, backgroundColor: colors.border, marginVertical: 12 },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6,
  },
});
