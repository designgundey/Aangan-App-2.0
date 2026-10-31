import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Heart,
  MapPin,
  Receipt,
  SealCheck,
  ShareNetwork,
  Star,
  Tag,
  Translate,
} from 'phosphor-react-native';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  LocationCard,
  ReportSheet,
  ReviewSheet,
  Photo,
  PrimaryButton,
  Screen,
  ScreenHeader,
  Touch,
  Txt,
} from '@/components';
import type { ReportTarget } from '@/components';
import { useDatesTaken } from '@/data/useAvailability';
import { useReviews } from '@/data/useReviews';
import { useStay } from '@/data/useStays';
import { formatDateLong, inr, nightsBetween, toSearchParams, queryFromParams } from '@/data/search';
import { ApiError, isApiEnabled } from '@/api/client';
import { useI18n } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { hostFor, offersFor } from '@/lib/listingMeta';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { guestsNightsLabel, homestayTotal } from '@/lib/pricing';
import { useOptimisticSaved } from '@/state/useOptimisticSaved';
import { useStore } from '@/state/store';
import { colors, radius, shadow } from '@/theme';

/**
 * 02 · HOMESTAY DETAIL — built the way the website's listing page is (frontend/src/pages/
 * ListingDetail.tsx and components/listing-detail): a full-height photo hero with the title on
 * it, then one section per topic, with the same headings in the same order:
 * About · Photos · What this place offers · Explore the Stay · Meet your host · Where you'll be ·
 * Reserve · What guests say. The floating "From ₹… · Reserve" card is the website's
 * MobileStickyBar.
 */
export default function StayDetail() {
  const params = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { state, toggleSaved, usingApi } = useStore();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const saved = state.savedIds.includes(params.id);
  const [liked, setLiked] = useOptimisticSaved(saved);
  const { reviews, summary, reload: reloadReviews } = useReviews(params.id);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [photoIndex, setPhotoIndex] = useState(0);

  const { stay, loading, error } = useStay(params.id);
  const query = useMemo(() => queryFromParams(params), [params]);
  const nights = nightsBetween(query.checkIn, query.checkOut);
  const datesTaken = useDatesTaken(
    stay?.id,
    query.checkIn,
    query.checkOut,
    stay != null && stay.listingType !== 'driver'
  );

  /** Saving needs an account and the pass, like booking; send the guest to whichever is missing. */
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
    });
  };

  if (loading && !stay) {
    return (
      <Screen>
        <ScreenHeader />
        <View style={styles.centre}>
          <ActivityIndicator color={colors.pine} />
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

  // The host's price for the requested nights, settled with the host directly.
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
  const here = `/stay/${stay.id}`;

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
  const verified = stay.providerVerified ?? stay.hostMeta === 'Verified provider';
  const reviewCount = summary?.count ?? stay.reviews;
  const average = summary?.count ? summary.average : stay.rating;
  const heroHeight = Math.round(screenHeight * 0.86);
  const contentWidth = Math.min(screenWidth, 760);
  const priceLabel = inr(stay.pricePerNight);

  const shareStay = () =>
    void Share.share({
      title: stay.name,
      message: `${stay.name}\n${WEB_BASE}/listing/${encodeURIComponent(stay.id)}`,
    });

  return (
    <Screen edges="none">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}>
        {/* ── Hero: the photo fills the screen, the title sits on it ───────────── */}
        <View style={{ height: heroHeight, backgroundColor: colors.mist }}>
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
                height={heroHeight}
                width={screenWidth}
              />
            ))}
          </ScrollView>
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0.40)', 'rgba(0,0,0,0.85)']}
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={[styles.heroTop, { top: insets.top + 12 }]}>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={t('detailBack')}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/category/homestay' as never))}
              style={styles.heroBtn}
            >
              <ArrowLeft size={18} color={colors.ink} />
            </Touch>
            <View style={styles.heroActions}>
              <Touch
                accessibilityRole="button"
                accessibilityState={{ selected: liked }}
                accessibilityLabel={liked ? t('unsaveStay') : t('saveStay')}
                onPress={onToggleSave}
                style={styles.heroBtn}
              >
                <Heart size={18} weight={liked ? 'fill' : 'regular'} color={liked ? colors.flag : colors.ink} />
              </Touch>
              <Touch accessibilityRole="button" accessibilityLabel={t('detailShare')} onPress={shareStay} style={styles.heroBtn}>
                <ShareNetwork size={18} color={colors.ink} />
              </Touch>
            </View>
          </View>

          {photos.length > 1 ? (
            <View style={[styles.counter, { top: insets.top + 68 }]}>
              <Txt font="bodySemi" size={11} color="#FFFFFF">
                {photoIndex + 1} / {photos.length}
              </Txt>
            </View>
          ) : null}

          <View pointerEvents="none" style={styles.heroContent}>
            <View style={styles.heroChip}>
              <Txt font="bodySemi" size={12} color={colors.chipInk}>
                {t('categoryHomestays')}
              </Txt>
            </View>
            <Txt font="displayBlack" size={42} lineHeight={44} color="#FFFFFF" style={styles.heroTitle}>
              {stay.name}
            </Txt>
            {verified ? (
              <View style={styles.heroVerified}>
                <SealCheck size={14} color={colors.pine} />
                <Txt font="bodyBold" size={12} color={colors.pine}>
                  {t('detailVerified')}
                </Txt>
              </View>
            ) : null}
            <View style={styles.heroMeta}>
              <View style={styles.row}>
                <MapPin size={18} color="rgba(255,255,255,0.9)" />
                <Txt font="bodySemi" size={16} color="rgba(255,255,255,0.92)">
                  {stay.area}
                </Txt>
              </View>
              {!unpriced ? (
                <Txt font="bodySemi" size={16} color="rgba(255,255,255,0.92)">
                  {priceLabel}
                  <Txt size={16} color="rgba(255,255,255,0.75)">
                    {' '}
                    {t('perHead')}
                  </Txt>
                </Txt>
              ) : null}
            </View>
          </View>
        </View>

        <View style={{ width: contentWidth, alignSelf: 'center' }}>
          {/* ── About this place ─────────────────────────────────────────────── */}
          <Section tone="bg">
            <SectionHead label={t('detailAbout')} title={stay.name} />
            {stay.description ? (
              <Txt size={17} lineHeight={27} color={colors.ink} style={{ marginTop: 24 }}>
                {stay.description}
              </Txt>
            ) : null}
            {tags.length ? (
              <View style={styles.tagRow}>
                {tags.map((tag) => (
                  <View key={tag} style={styles.tag}>
                    <Tag size={11} color={colors.chipInk} />
                    <Txt font="bodySemi" size={12} color={colors.chipInk}>
                      {tag}
                    </Txt>
                  </View>
                ))}
              </View>
            ) : null}
          </Section>

          {/* ── Photos ───────────────────────────────────────────────────────── */}
          {stayImages.length ? (
            <Section tone="white">
              <SectionHead title={t('detailPhotosTitle')} note={t('detailPhotosNote')} />
              <View style={{ marginTop: 32, gap: 16 }}>
                {stayImages.map((uri, i) => (
                  <Photo
                    key={uri}
                    uri={uri}
                    label={t('photoOf', { n: i + 1, total: stayImages.length })}
                    height={Math.round(((contentWidth - 32) * 3) / 4)}
                    radius={radius.card}
                    style={styles.photoBorder}
                  />
                ))}
              </View>
            </Section>
          ) : null}

          {/* ── What this place offers ───────────────────────────────────────── */}
          {offers.length ? (
            <Section tone="mist">
              <SectionHead title={t('detailOffersTitle')} />
              <View style={{ marginTop: 32, gap: 16 }}>
                {offers.map(({ Icon, label }) => (
                  <View key={label} style={styles.offer}>
                    <Icon size={24} color={colors.pine} />
                    <Txt font="bodySemi" size={15} color={colors.ink} style={{ flex: 1 }}>
                      {label}
                    </Txt>
                  </View>
                ))}
              </View>
            </Section>
          ) : null}

          {/* ── Explore the Stay ─────────────────────────────────────────────── */}
          {stayImages.length ? (
            <Section tone="white">
              <SectionHead label={t('detailPhotosLabel')} title={t('detailStayGalleryTitle')} />
              <View style={styles.galleryGrid}>
                {stayImages.map((uri, i) => (
                  <Photo
                    key={uri}
                    uri={uri}
                    label={t('photoOf', { n: i + 1, total: stayImages.length })}
                    height={Math.round(((contentWidth - 48) / 2) * 0.75)}
                    width={(contentWidth - 48) / 2}
                    radius={radius.panel}
                    style={styles.photoBorder}
                  />
                ))}
              </View>
            </Section>
          ) : null}

          {/* ── Meet your host ───────────────────────────────────────────────── */}
          <Section tone="bg">
            <SectionHead title={t('detailHostTitle')} />
            <View style={{ marginTop: 32 }}>
              {hostAvatar ? (
                <Photo uri={hostAvatar} label={host.name} height={144} width={144} radius={72} style={styles.avatarRing} />
              ) : (
                <LinearGradient colors={[colors.pine, colors.pineDark]} style={[styles.avatar, styles.avatarRing]}>
                  <Txt font="displayBlack" size={56} color="#FFFFFF">
                    {host.initial}
                  </Txt>
                </LinearGradient>
              )}
              <View style={[styles.row, { marginTop: 24, flexWrap: 'wrap', gap: 8 }]}>
                <Txt font="displayBlack" size={24} color={colors.ink}>
                  {host.name}
                </Txt>
                {host.verified ? (
                  <View style={styles.verifiedPill}>
                    <SealCheck size={12} color={colors.pine} />
                    <Txt font="bodyBold" size={11} color={colors.pine}>
                      {t('detailVerified')}
                    </Txt>
                  </View>
                ) : null}
              </View>
              <View style={[styles.row, { marginTop: 8 }]}>
                <MapPin size={13} color={colors.inkSoft} />
                <Txt size={14} color={colors.inkSoft}>
                  {stay.area}
                </Txt>
              </View>
              <Txt size={17} lineHeight={27} color={colors.ink} style={{ marginTop: 24 }}>
                {host.bio}
              </Txt>
              <View style={[styles.row, { marginTop: 20, alignItems: 'flex-start' }]}>
                <Translate size={18} color={colors.pine} />
                <Txt size={15} color={colors.inkSoft} style={{ flex: 1 }}>
                  {t('detailSpeaks')}: {host.languages.join(', ')}
                </Txt>
              </View>
            </View>
          </Section>

          {/* ── Where you'll be ──────────────────────────────────────────────── */}
          {typeof stay.latitude === 'number' && typeof stay.longitude === 'number' ? (
            <Section tone="bg">
              <SectionHead title={t('detailWhereTitle')} />
              <View style={{ marginTop: 32 }}>
                <LocationCard
                  latitude={stay.latitude}
                  longitude={stay.longitude}
                  label={`${stay.name}, ${stay.area}`}
                  verified={stay.locationVerified}
                />
              </View>
            </Section>
          ) : null}

          {/* ── Reserve ──────────────────────────────────────────────────────── */}
          <Section tone="white">
            <SectionHead
              label={t('detailReserveLabel')}
              title={unpriced ? t('noPriceSet') : `${priceLabel}${t('perHead')}`}
            />
            <LinearGradient colors={['#FFFFFF', colors.mist]} style={styles.card}>
              <View style={styles.fieldRow}>
                <Field label={t('detailCheckIn')} value={formatDateLong(query.checkIn)} onPress={goBook} />
                <Field label={t('detailCheckOut')} value={formatDateLong(query.checkOut)} onPress={goBook} />
              </View>
              <Field label={t('detailGuests')} value={String(guestCount)} onPress={goBook} style={{ marginTop: 16 }} />

              <View style={styles.priceBox}>
                <View style={styles.row}>
                  <Receipt size={14} color={colors.inkSoft} />
                  <Txt font="bodyBold" size={11} color={colors.inkSoft} letterSpacing={1.4}>
                    {t('detailPriceDetails')}
                  </Txt>
                </View>
                {unpriced ? (
                  <Txt size={14} color={colors.ink} style={{ marginTop: 12 }}>
                    {t('askHostPrice')}
                  </Txt>
                ) : (
                  <>
                    <View style={[styles.between, { marginTop: 12 }]}>
                      <Txt size={14} color={colors.ink}>
                        {priceLabel} × {guestCount} × {nights}
                      </Txt>
                      <Txt font="bodyBold" size={14} color={colors.ink}>
                        {inr(hostTotal)}
                      </Txt>
                    </View>
                    <Txt size={12} lineHeight={17} color={colors.inkSoft} style={{ marginTop: 4 }}>
                      {stayFacts} · {t('paidToHostNote')}
                    </Txt>
                  </>
                )}
                {datesTaken ? (
                  <Txt font="bodyBold" size={12} color={colors.danger} style={{ marginTop: 8 }}>
                    {t('datesTakenShort')}
                  </Txt>
                ) : null}
                <View style={styles.divider} />
                <Txt font="bodyBold" size={14} color={colors.pine}>
                  {t('detailFree')}
                </Txt>
                <Touch accessibilityRole="link" onPress={() => router.push('/legal' as never)} style={{ marginTop: 8 }}>
                  <Txt font="bodySemi" size={12} color={colors.pine} style={{ textDecorationLine: 'underline' }}>
                    {t('detailFeesLink')}
                  </Txt>
                </Touch>
              </View>

              <PrimaryButton label={t('ctaBookNow')} arrow onPress={goBook} disabled={unpriced} style={{ marginTop: 16 }} />
              {/* Contact and the exact pin unlock only once a booking is confirmed. */}
              <Txt size={12} lineHeight={18} color={colors.inkSoft} center style={{ marginTop: 12 }}>
                {t('bookingPrivacyBody')}
              </Txt>
            </LinearGradient>
          </Section>

          {/* ── What guests say ──────────────────────────────────────────────── */}
          <Section tone="bg">
            <SectionHead label={t('detailReviewsLabel')} title={t('detailReviewsTitle')} />
            {reviewCount > 0 ? (
              <View style={[styles.row, { marginTop: 16, gap: 10 }]}>
                <Stars value={average} size={22} />
                <Txt font="displayBold" size={18} color={colors.ink}>
                  {average.toFixed(1)}
                </Txt>
                <Txt size={14} color={colors.inkSoft}>
                  {reviewCount} {reviewCount === 1 ? t('reviewOne') : t('reviews')}
                </Txt>
              </View>
            ) : null}

            <LinearGradient colors={['#FFFFFF', colors.mist]} style={styles.card}>
              <Txt font="displayBold" size={18} color={colors.ink}>
                {t('writeReview')}
              </Txt>
              <Touch accessibilityRole="button" accessibilityLabel={t('writeReview')} onPress={() => setReviewOpen(true)}>
                <View style={[styles.row, { marginTop: 14, gap: 6 }]}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} size={26} color={colors.borderStrong} />
                  ))}
                </View>
                <View style={styles.reviewPrompt}>
                  <Txt size={14} color={colors.textFaint}>
                    {t('detailReviewPrompt')}
                  </Txt>
                </View>
              </Touch>
              <PrimaryButton
                label={t('detailPostReview')}
                onPress={() => setReviewOpen(true)}
                style={{ marginTop: 16, alignSelf: 'flex-start' }}
              />
            </LinearGradient>

            {reviews.length === 0 ? (
              <Txt size={14} color={colors.inkSoft} style={{ marginTop: 20 }}>
                {t('beFirstToReview')}
              </Txt>
            ) : null}
            <View style={{ marginTop: 24, gap: 16 }}>
              {reviews.map((r) => {
                const name = r.author_name || t('reviewAnonymous');
                return (
                  <View key={r.id} style={styles.reviewCard}>
                    <View style={styles.row}>
                      <LinearGradient colors={[colors.pine, colors.pineDark]} style={styles.reviewAvatar}>
                        <Txt font="bodyBold" size={14} color="#FFFFFF">
                          {name.trim().charAt(0).toUpperCase()}
                        </Txt>
                      </LinearGradient>
                      <View style={{ flex: 1, marginLeft: 4 }}>
                        <Txt font="bodyBold" size={14} color={colors.ink} numberOfLines={1}>
                          {name}
                        </Txt>
                        <Txt size={11} color={colors.inkSoft}>
                          {new Date(r.created_at).toLocaleDateString('en-IN')}
                        </Txt>
                      </View>
                      <Stars value={r.rating} size={15} />
                      {isApiEnabled() && r.user_id !== state.user.id ? (
                        <Touch
                          accessibilityRole="button"
                          accessibilityLabel={`${t('reportReviewTitle')}: ${name}`}
                          hitSlop={10}
                          onPress={() => setReportTarget({ type: 'review', id: r.id, authorId: r.user_id, authorName: name })}
                          style={{ marginLeft: 10 }}
                        >
                          <Txt font="bodyBold" size={12} color={colors.inkSoft}>
                            {t('reportReviewLink')}
                          </Txt>
                        </Touch>
                      ) : null}
                    </View>
                    {r.comment ? (
                      <Txt size={14} lineHeight={21} color={colors.ink} style={{ marginTop: 12 }}>
                        {r.comment}
                      </Txt>
                    ) : null}
                  </View>
                );
              })}
            </View>
            {isApiEnabled() ? (
              <Touch
                accessibilityRole="button"
                onPress={() => setReportTarget({ type: 'listing', id: stay.id })}
                style={{ marginTop: 24, alignSelf: 'flex-start' }}
              >
                <Txt font="bodyBold" size={12} color={colors.inkSoft} style={{ textDecorationLine: 'underline' }}>
                  {t('reportListingLink')}
                </Txt>
              </Touch>
            ) : null}
          </Section>
        </View>
      </ScrollView>

      {/* ── The website's floating "From ₹… · Reserve" card ────────────────── */}
      <View style={[styles.sticky, { bottom: insets.bottom + 12 }]}>
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={10} color={colors.inkSoft} letterSpacing={1.2}>
            {t('detailFrom')}
          </Txt>
          {unpriced ? (
            <Txt font="displayBold" size={15} color={colors.ink}>
              {t('noPriceSet')}
            </Txt>
          ) : (
            <Txt font="displayBlack" size={17} color={colors.ink}>
              {priceLabel}
              <Txt size={11} color={colors.inkSoft}>
                {t('perHead')}
              </Txt>
            </Txt>
          )}
          {datesTaken ? (
            <Txt font="bodyBold" size={10.5} color={colors.danger}>
              {t('datesTakenShort')}
            </Txt>
          ) : null}
        </View>
        <PrimaryButton label={t('ctaBookNow')} arrow onPress={goBook} disabled={unpriced} style={{ paddingHorizontal: 22 }} />
      </View>

      <ReportSheet
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onBlocked={reloadReviews}
        onNeedsAccount={() => router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}` as never)}
      />
      <ReviewSheet
        listingId={stay.id}
        listingTitle={stay.name}
        visible={reviewOpen}
        onClose={() => setReviewOpen(false)}
        onPosted={reloadReviews}
        onNeedsPass={() => router.push(`/pass?next=${encodeURIComponent(here)}` as never)}
        onNeedsAccount={() => router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}` as never)}
      />
    </Screen>
  );
}

/* ── The website's section primitives (listing-detail/primitives.tsx) ─────── */

const SECTION_BG = { bg: colors.bg, white: colors.surface, mist: colors.mist } as const;

function Section({ tone, children }: { tone: keyof typeof SECTION_BG; children: React.ReactNode }) {
  return <View style={[styles.section, { backgroundColor: SECTION_BG[tone] }]}>{children}</View>;
}

function SectionHead({ label, title, note }: { label?: string; title: string; note?: string }) {
  return (
    <View>
      {label ? (
        <Txt font="bodyBold" size={11} color={colors.inkSoft} letterSpacing={1.6} style={{ marginBottom: 12 }}>
          {label}
        </Txt>
      ) : null}
      <Txt font="displayBlack" size={28} lineHeight={33} color={colors.ink} style={{ letterSpacing: -0.4 }}>
        {title}
      </Txt>
      {note ? (
        <Txt size={15} lineHeight={22} color={colors.inkSoft} style={{ marginTop: 10 }}>
          {note}
        </Txt>
      ) : null}
    </View>
  );
}

function Field({
  label,
  value,
  onPress,
  style,
}: {
  label: string;
  value: string;
  onPress: () => void;
  style?: object;
}) {
  return (
    <View style={[{ flex: 1 }, style]}>
      <Txt font="bodySemi" size={12} color={colors.ink} style={{ marginBottom: 6 }}>
        {label}
      </Txt>
      <Touch accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={onPress} style={styles.field}>
        <Txt size={14} color={colors.ink} numberOfLines={1}>
          {value}
        </Txt>
      </Touch>
    </View>
  );
}

function Stars({ value, size }: { value: number; size: number }) {
  return (
    <View style={[styles.row, { gap: 2 }]}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} weight="fill" color={n <= Math.round(value) ? colors.gold : colors.borderStrong} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },

  heroTop: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  heroActions: { flexDirection: 'row', gap: 8 },
  heroBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContent: { position: 'absolute', left: 16, right: 16, bottom: 104, alignItems: 'flex-start' },
  heroChip: {
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroTitle: { marginTop: 18, letterSpacing: -1 },
  heroVerified: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  heroMeta: { marginTop: 18, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 8 },
  counter: {
    position: 'absolute',
    right: 16,
    backgroundColor: 'rgba(20,32,26,0.7)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },

  section: { paddingHorizontal: 16, paddingVertical: 64 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 24 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mist,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  photoBorder: { borderWidth: 1, borderColor: colors.line },
  offer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
  },
  galleryGrid: { marginTop: 32, flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  avatar: { width: 144, height: 144, borderRadius: 72, alignItems: 'center', justifyContent: 'center' },
  avatarRing: { borderWidth: 4, borderColor: '#FFFFFF', ...shadow.card },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,124,133,0.1)',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },

  card: { marginTop: 32, padding: 24, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.line },
  fieldRow: { flexDirection: 'row', gap: 12 },
  field: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.input,
  },
  priceBox: {
    marginTop: 20,
    padding: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
  },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 14 },
  reviewPrompt: {
    marginTop: 14,
    minHeight: 80,
    padding: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.input,
  },
  reviewCard: {
    padding: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
  },
  reviewAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },

  sticky: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 18,
    paddingRight: 8,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    ...shadow.card,
  },
});
