import { useLocalSearchParams, useRouter } from 'expo-router';
import { Heart, MapPin, ShareNetwork, Translate } from 'phosphor-react-native';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';

import {
  Card,
  Chip,
  LocationCard,
  ReportSheet,
  ReviewSheet,
  Monogram,
  Photo,
  PrimaryButton,
  Screen,
  ScreenHeader,
  Slab,
  Touch,
  Txt,
} from '@/components';
import type { ReportTarget } from '@/components';
import { useDatesTaken } from '@/data/useAvailability';
import { useReviews } from '@/data/useReviews';
import { useStay } from '@/data/useStays';
import {
  formatDateLong,
  inr,
  nightsBetween,
  toSearchParams,
  queryFromParams,
} from '@/data/search';
import { ApiError, isApiEnabled } from '@/api/client';
import { useI18n } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { hostFor, offersFor, prettyTag } from '@/lib/listingMeta';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { guestsNightsLabel, homestayTotal } from '@/lib/pricing';
import { useOptimisticSaved } from '@/state/useOptimisticSaved';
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
  const [liked, setLiked] = useOptimisticSaved(saved);
  const { reviews, summary, reload: reloadReviews } = useReviews(params.id);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const { width: screenWidth } = useWindowDimensions();

  const { stay, loading, error } = useStay(params.id);
  const query = useMemo(() => queryFromParams(params), [params]);
  const nights = nightsBetween(query.checkIn, query.checkOut);
  const datesTaken = useDatesTaken(
    stay?.id,
    query.checkIn,
    query.checkOut,
    stay != null && stay.listingType !== 'driver'
  );

  // Null until the guest picks; the lead rate stands in meanwhile, so the
  // selection survives the listing arriving asynchronously.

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
    setLiked(!liked);
    void toggleSaved(params.id).catch((err) => {
      setLiked(saved);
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
            onPress={() => router.replace('/category/homestay' as never)}
            style={{ marginTop: 16, paddingHorizontal: 26 }}
          />
        </View>
      </Screen>
    );
  }

  // The host's price for the requested nights. Shown so a traveller can budget, not quoted as
  // something the platform will collect — it is settled with the host directly.
  const guestCount = query.adults + query.children;
  const hostTotal = homestayTotal(stay.pricePerNight, nights, guestCount);
  const stayFacts = guestsNightsLabel(guestCount, nights, {
    guest: t('guestOne'),
    guests: t('guests').toLowerCase(),
    night: t('night'),
    nights: t('nights'),
  });

  // A host who has not set a price yet. Booking it would reserve nights at ₹0.
  const unpriced = stay.pricePerNight <= 0;
  const goBook = () => router.push(`/book/${stay.id}?${toSearchParams(query)}` as never);

  // The same sections, in the same order, as the website's listing page: about, what it offers,
  // the host's photos, the host, where it is, reviews.
  const source = {
    type: stay.listingType ?? 'homestay',
    tags: stay.tags ?? stay.chips,
    extras: stay.extras,
    provider_id: stay.providerId,
    provider_verified: stay.providerVerified,
    title: stay.name,
  };
  const offers = offersFor(source);
  const host = hostFor(source);
  const hostAvatar = fixMediaUrl(host.avatar);
  const stayImages = stay.images ?? [];
  const photos = [...new Set([stay.photo, ...stayImages].filter((u): u is string => !!u))];
  const tags = stay.tags?.length ? stay.tags : stay.chips;
  const shareStay = () =>
    void Share.share({
      title: stay.name,
      message: `${stay.name}\n${WEB_BASE}/listing/${encodeURIComponent(stay.id)}`,
    });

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
          {/* "★ 0" reads as a bad score; a listing nobody has reviewed yet is new, not zero-rated. */}
          <Txt font="bodyBold" size={15} color={colors.green}>
            {stay.reviews > 0 ? `★ ${stay.rating}` : t('ratingNew')}
          </Txt>
          {stay.reviews > 0 ? (
            <Txt size={11} color={colors.textFaint}>
              {stay.reviews} {stay.reviews === 1 ? t('reviewOne') : t('reviews')}
            </Txt>
          ) : null}
        </View>
      </View>

      {stay.description ? (
        <>
          <Slab style={{ marginTop: 20, marginBottom: 8 }}>{t('detailAbout')}</Slab>
          <Txt size={14} lineHeight={22} color={colors.textBody}>
            {stay.description}
          </Txt>
        </>
      ) : null}

      {tags.length ? (
        <View style={styles.chipRow}>
          {tags.map((c) => (
            <Chip key={c} label={prettyTag(c)} />
          ))}
        </View>
      ) : null}

      {offers.length ? (
        <>
          <Slab style={{ marginTop: 22, marginBottom: 10 }}>{t('amenitiesTitle')}</Slab>
          <View style={styles.offerGrid}>
            {offers.map(({ Icon, label }) => (
              <View key={label} style={styles.offer}>
                <Icon size={20} color={colors.green} />
                <Txt font="bodySemi" size={12.5} color={colors.text} style={{ flex: 1 }}>
                  {label}
                </Txt>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {stayImages.length ? (
        <>
          <Slab style={{ marginTop: 22, marginBottom: 10 }}>{t('detailStayPhotos')}</Slab>
          <View style={styles.photoGrid}>
            {stayImages.map((uri, i) => (
              <Photo
                key={uri}
                uri={uri}
                label={t('photoOf', { n: i + 1, total: stayImages.length })}
                height={isDesktop ? 170 : 118}
                width="48.5%"
                radius={radius.tileSm}
              />
            ))}
          </View>
        </>
      ) : null}

      <Slab style={{ marginTop: 22, marginBottom: 10 }}>{t('detailHost')}</Slab>
      <Card style={styles.hostCard}>
        <View style={styles.hostTop}>
          {hostAvatar ? (
            <Photo uri={hostAvatar} label={host.name} height={56} width={56} radius={28} />
          ) : (
            <Monogram letter={host.initial} size={56} corner={28} />
          )}
          <View style={{ flex: 1 }}>
            <Txt font="displayBold" size={17}>
              {host.name}
            </Txt>
            {host.verified ? (
              <Txt font="bodyBold" size={11.5} color={colors.green} style={{ marginTop: 2 }}>
                {t('verified')}
              </Txt>
            ) : null}
            <View style={styles.hostLine}>
              <MapPin size={13} color={colors.textMuted} />
              <Txt size={12} color={colors.textMuted} style={{ flex: 1 }}>
                {stay.area}
              </Txt>
            </View>
          </View>
        </View>
        <Txt size={13.5} lineHeight={21} color={colors.textBody} style={{ marginTop: 12 }}>
          {host.bio}
        </Txt>
        <View style={[styles.hostLine, { marginTop: 10 }]}>
          <Translate size={16} color={colors.green} />
          <Txt size={12.5} color={colors.textMuted} style={{ flex: 1 }}>
            {t('detailSpeaks')}: {host.languages.join(', ')}
          </Txt>
        </View>
      </Card>

      {typeof stay.latitude === 'number' && typeof stay.longitude === 'number' ? (
        <>
          <Slab style={{ marginTop: 20, marginBottom: 9 }}>{t('locationTitle')}</Slab>
          <LocationCard
            latitude={stay.latitude}
            longitude={stay.longitude}
            label={`${stay.name}, ${stay.area}`}
            verified={stay.locationVerified}
          />
        </>
      ) : null}

      {/* What guests actually wrote. The star average above was already live; this is the text. */}
      <View style={styles.reviews}>
        <View style={styles.reviewHead}>
          <Slab size={10} letterSpacing={0.8} style={{ flex: 1 }}>
            {t('reviewsHeading')}
          </Slab>
          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('writeReview')}
            onPress={() => setReviewOpen(true)}
          >
            <Txt font="bodyBold" size={12.5} color={colors.green}>
              {t('writeReview')}
            </Txt>
          </Touch>
        </View>
        {reviews.length === 0 ? (
          <Txt size={12.5} color={colors.textFaint} style={{ marginTop: 8 }}>
            {t('beFirstToReview')}
          </Txt>
        ) : null}
          {reviews.slice(0, 3).map((r) => (
            <Card key={r.id} style={styles.reviewCard}>
              <View style={styles.reviewTop}>
                <Txt font="bodyBold" size={13} style={{ flex: 1 }}>
                  {r.author_name || t('reviewAnonymous')}
                </Txt>
                <Txt font="bodyBold" size={12.5} color={colors.green}>
                  ★ {r.rating}
                </Txt>
                {isApiEnabled() && r.user_id !== state.user.id ? (
                  <Touch
                    accessibilityRole="button"
                    accessibilityLabel={`${t('reportReviewTitle')}: ${r.author_name || t('reviewAnonymous')}`}
                    hitSlop={10}
                    onPress={() =>
                      setReportTarget({
                        type: 'review',
                        id: r.id,
                        authorId: r.user_id,
                        authorName: r.author_name || t('reviewAnonymous'),
                      })
                    }
                  >
                    <Txt size={11.5} color={colors.textFaint}>
                      {t('reportReviewLink')}
                    </Txt>
                  </Touch>
                ) : null}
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
          {isApiEnabled() ? (
            <Touch
              accessibilityRole="button"
              onPress={() => setReportTarget({ type: 'listing', id: stay.id })}
              style={{ marginTop: 14, alignSelf: 'flex-start' }}
            >
              <Txt size={12} color={colors.textFaint} style={{ textDecorationLine: 'underline' }}>
                {t('reportListingLink')}
              </Txt>
            </Touch>
          ) : null}
      </View>

      <ReportSheet
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onBlocked={reloadReviews}
        onNeedsAccount={() => router.push(`/(onboarding)/login?next=${encodeURIComponent(`/stay/${stay.id}`)}` as never)}
      />

      <ReviewSheet
        listingId={stay.id}
        listingTitle={stay.name}
        visible={reviewOpen}
        onClose={() => setReviewOpen(false)}
        onPosted={reloadReviews}
        onNeedsPass={() => router.push(`/pass?next=${encodeURIComponent(`/stay/${stay.id}`)}` as never)}
        onNeedsAccount={() => router.push(`/(onboarding)/login?next=${encodeURIComponent(`/stay/${stay.id}`)}` as never)}
      />
    </>
  );

  // A public listing is enough to decide whether to book, but not an introduction to the host.
  // Direct contact and the precise map pin unlock only from a confirmed booking.
  const bookingPrivacyNotice = (
    <Card style={styles.bookingPrivacy}>
      <Slab size={10}>{t('bookingPrivacyTitle')}</Slab>
      <Txt size={12.5} lineHeight={19} color={colors.textBody} style={{ marginTop: 5 }}>
        {t('bookingPrivacyBody')}
      </Txt>
    </Card>
  );

  /* ── Desktop: gallery + content left, sticky booking card right ────────── */

  if (isDesktop) {
    return (
      <Screen>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.wideScroll}>
          <View style={styles.wideInner}>
            <View style={styles.gallery}>
              <Photo uri={photos[0]} label={stay.heroLabel} height={340} radius={radius.card} style={{ flex: 2 }} />
              <View style={styles.galleryCol}>
                <Photo uri={photos[1] ?? photos[0]} label={stay.photoLabel} height={162} radius={radius.cardSm} />
                <Photo uri={photos[2]} label={stay.photoLabel} height={162} radius={radius.cardSm} />
              </View>
            </View>

            <View style={styles.wideSplit}>
              <View style={styles.wideMain}>
                {overview}
                <View style={{ marginTop: 26 }}>{bookingPrivacyNotice}</View>
              </View>

              <View style={styles.bookCol}>
                <Card style={styles.bookCard}>
                  <Slab size={9.5}>{t('yourStay')}</Slab>
                  <Txt font="bodyBold" size={13.5} style={{ marginTop: 4 }}>
                    {formatDateLong(query.checkIn)} – {formatDateLong(query.checkOut)}
                  </Txt>
                  <Txt size={11.5} color={colors.textFaint}>
                    {stayFacts}
                  </Txt>
                  {datesTaken ? (
                    <Txt font="bodyBold" size={11.5} color={colors.danger} style={{ marginTop: 4 }}>
                      {t('datesTakenShort')}
                    </Txt>
                  ) : null}

                  <View style={styles.bookDivider} />

                  <View style={styles.bookRow}>
                    <Txt size={12.5} color={colors.textBody}>
                      {inr(stay.pricePerNight)} × {guestCount} × {nights}
                    </Txt>
                    <Txt font="bodyBold" size={12.5}>
                      {inr(hostTotal)}
                    </Txt>
                  </View>
                  <Txt size={11} lineHeight={16} color={colors.textFaint} style={{ marginTop: 4 }}>
                    {t('paidToHostNote')}
                  </Txt>

                  <View style={styles.bookDivider} />

                  <View style={styles.bookRow}>
                    <Txt font="displayBold" size={14}>
                      {t('platformFeeLabel')}
                    </Txt>
                    <Txt font="displayBlack" size={19} color={colors.green}>
                      {t('platformFeeFree')}
                    </Txt>
                  </View>

                  <View style={styles.bookCtaRow}>
                    <PrimaryButton
                      label={t('ctaBookNow')}
                      arrow
                      onPress={goBook}
                      disabled={unpriced}
                      style={{ flex: 1 }}
                      haptic="medium"
                    />
                    <Touch
                      accessibilityRole="button"
                      accessibilityState={{ selected: liked }}
                      accessibilityLabel={liked ? t('unsaveStay') : t('saveStay')}
                      onPress={onToggleSave}
                      style={styles.bookHeart}
                    >
                      <Heart size={23} weight={liked ? 'fill' : 'regular'} color={liked ? '#ED4956' : colors.ink} />
                    </Touch>
                  </View>
                  <Txt size={11} color={colors.textFaint} center style={{ marginTop: 8 }}>
                    {t('platformFeeNote')}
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
          {/* Swipe through every photo, as the website's gallery shows them. */}
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) =>
              setPhotoIndex(Math.round(e.nativeEvent.contentOffset.x / Math.max(1, screenWidth)))
            }
          >
            {(photos.length ? photos : [undefined]).map((uri, i) => (
              <Photo
                key={uri ?? 'none'}
                uri={uri}
                label={i === 0 ? stay.heroLabel : t('photoOf', { n: i + 1, total: photos.length })}
                height={300}
                width={screenWidth}
              />
            ))}
          </ScrollView>
          <Touch
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/category/homestay' as never))}
            style={[styles.heroBtn, { left: 18 }]}
          >
            <Txt size={16}>←</Txt>
          </Touch>
          <Touch
            accessibilityRole="button"
            accessibilityState={{ selected: liked }}
            accessibilityLabel={liked ? t('unsaveStay') : t('saveStay')}
            onPress={onToggleSave}
            style={[styles.heroBtn, styles.heroHeart, { right: 18 }]}
          >
            <Heart size={27} weight={liked ? 'fill' : 'regular'} color={liked ? '#ED4956' : colors.ink} />
          </Touch>
          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('detailShare')}
            onPress={shareStay}
            style={[styles.heroBtn, styles.heroShare]}
          >
            <ShareNetwork size={20} color={colors.ink} />
          </Touch>
          {photos.length > 1 ? (
            <View style={styles.counter}>
              <Txt font="bodySemi" size={11} color={colors.surface}>
                {photoIndex + 1} / {photos.length}
              </Txt>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          {overview}
          <View style={{ marginTop: 24 }}>{bookingPrivacyNotice}</View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={{ flex: 1 }}>
          {unpriced ? (
            <>
              <Txt font="displayBlack" size={16}>
                {t('noPriceSet')}
              </Txt>
              <Txt size={10.5} color={colors.textFaint}>
                {t('askHostPrice')}
              </Txt>
            </>
          ) : (
            <Txt font="displayBlack" size={19}>
              {inr(stay.pricePerNight)}
              <Txt size={11} color={colors.textFaint}>
                {t('perHead')}
              </Txt>
            </Txt>
          )}
          {unpriced ? null : datesTaken ? (
            <Txt font="bodyBold" size={10.5} color={colors.danger}>
              {t('datesTakenShort')}
            </Txt>
          ) : (
            <Txt size={10.5} color={colors.textFaint}>
              {stayFacts} · {inr(hostTotal)}
            </Txt>
          )}
        </View>
        {/* One save button, on the photo. The bar used to repeat it beside Book now, so the same
            action appeared twice on one screen. */}
        <PrimaryButton label={t('ctaBookNow')} arrow style={{ flex: 1.2 }} onPress={goBook} disabled={unpriced} />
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
  heroHeart: { width: 50, height: 50, borderRadius: 25 },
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
  reviewHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  reviews: { marginTop: 18, gap: 8 },
  reviewCard: { paddingHorizontal: 14, paddingVertical: 12 },
  reviewTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  chipRow: { flexDirection: 'row', gap: 7, marginTop: 12, flexWrap: 'wrap' },
  offerGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  offer: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    paddingHorizontal: 12,
    paddingVertical: 13,
  },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  hostTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  hostLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  heroShare: { top: 62, right: 78 },
  bookingPrivacy: { paddingHorizontal: 16, paddingVertical: 14 },
  hostCard: { paddingHorizontal: 16, paddingVertical: 16 },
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
    gap: 16,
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
  bookCtaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  bookHeart: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
  },
  bookDivider: { height: 1, backgroundColor: colors.border, marginVertical: 12 },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6,
  },
});
