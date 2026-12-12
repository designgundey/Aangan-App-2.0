import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, View } from 'react-native';

import { ListingHostLinks, PrimaryButton, ReportSheet, ReviewSheet, Screen, ScreenHeader, Txt, useToast } from '@/components';
import type { ReportTarget } from '@/components';
import {
  AboutSection,
  DetailBody,
  DetailHero,
  NotLiveNotice,
  DetailPage,
  HostSection,
  LocationSection,
  RecommendedDriversSection,
  RoomsFoodSection,
  UnavailableNotice,
  OffersSection,
  PhotosSection,
  ReviewsSection,
  StayGallerySection,
  StickyPriceCard,
} from '@/components/listingDetail';
import { useDatesTaken } from '@/data/useAvailability';
import { useReviews } from '@/data/useReviews';
import { useStay } from '@/data/useStays';
import { inr, queryFromParams } from '@/data/search';
import { ApiError } from '@/api/client';
import { useI18n } from '@/i18n';
import { useAudience } from '@/lib/audience';
import { WEB_BASE } from '@/lib/legal';
import { hostFor, offersFor } from '@/lib/listingMeta';
import { openDirections } from '@/lib/contact';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { photoKindsFrom } from '@/lib/photoGroups';
import { roomsOf, type BookItem } from '@/lib/bookingForm';
import { roomOpen } from '@/lib/roomFit';
import { stayPrice } from '@/lib/stayPrice';
import { useOptimisticSaved } from '@/state/useOptimisticSaved';
import { useStore } from '@/state/store';
import { AgText, askToSwitch, BusinessBrowseNote, OwnListingPreview, useAgStyles, useAg, type Ag, type ViewAs } from '@/ag';

/**
 * 02 · HOMESTAY DETAIL — the website's listing page for a homestay (frontend/src/pages/
 * ListingDetail.tsx), built from the same sections as every other listing
 * (components/listingDetail): About · Photos · What this place offers · Explore the Stay ·
 * Meet your host · Where you'll be · Reserve · What guests say. It keeps its own screen because it
 * carries the search's dates and guests into booking.
 */
export default function StayDetail() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const params = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { state, toggleSaved, usingApi } = useStore();
  const { side } = useAudience();
  const saved = state.savedIds.includes(params.id);
  const [liked, setLiked] = useOptimisticSaved(saved);
  const { reviews, summary, reload: reloadReviews, stayRequired } = useReviews(params.id);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [viewAs, setViewAs] = useState<ViewAs>('owner');
  const toast = useToast();
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  const { stay, loading, error } = useStay(params.id);
  const query = useMemo(() => queryFromParams(params), [params]);
  // Only what the traveller actually searched for. queryFromParams fills gaps with a made-up trip
  // (a week out, 2 nights, 2 adults); carrying that into booking showed a total for dates and
  // people nobody chose. The website opens its form empty with 1 guest, so the app does too.
  const searched = useMemo(() => {
    const raw = params as Record<string, string | string[] | undefined>;
    const out = new URLSearchParams();
    for (const key of ['dest', 'in', 'out', 'adults', 'children', 'rooms']) {
      const v = raw[key];
      const value = Array.isArray(v) ? v[0] : v;
      if (value) out.set(key, value);
    }
    return out;
  }, [params]);
  const datesTaken = useDatesTaken(
    stay?.id,
    query.checkIn,
    query.checkOut,
    stay != null && stay.listingType !== 'driver' && searched.has('in')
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
          <ActivityIndicator color={c.r} />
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
          <Txt size={12.5} color={c.inkMuted} center style={{ marginTop: 6 }}>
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

  // On the business side a host's own listing opens as a preview ("View as" Your view / Guest view);
  // anyone else's opens to look at, and Book asks to switch to Traveller (the website's
  // ListingDetail, 2026-11-27).
  const ownPreview = side === 'business' && !!state.provider?.id && stay.providerId === state.provider.id;
  const browsing = side === 'business' && !ownPreview;
  const ownerView = ownPreview && viewAs === 'owner';

  const bookItem: BookItem = { type: 'homestay', price: stay.pricePerNight, extras: stay.extras as Record<string, any> };
  const stayRooms = roomsOf(bookItem);
  // The price it leads with, the same as its card (lib/stayPrice.ts): the cheapest open room per room
  // per night (per person when every room is), else the per-person rate.
  const lead = stayPrice(bookItem);
  // A host who has not set a price yet. Booking it would reserve nights at ₹0.
  const unpriced = !lead;
  const goBook = () => {
    if (ownPreview) { toast.show('info', t('bgPreviewBook')); return; }
    if (browsing && askToSwitch('book')) return;
    router.push(`/book/${stay.id}${searched.toString() ? `?${searched}` : ''}` as never);
  };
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
  const stayImages = stay.images ?? [];
  const photos = [...new Set([stay.photo, ...stayImages].filter((u): u is string => !!u))];
  const verified = stay.providerVerified ?? stay.hostMeta === 'Verified provider';
  const priceLabel = lead ? inr(lead.price) : '';
  const priceUnit = t(lead?.perRoom ? 'agPerRoomNight' : 'agPerHead');
  const ex = (stay.extras ?? {}) as Record<string, unknown>;
  // A host who switched availability off takes no bookings (the server refuses them too), nor
  // does one whose free start is used up and not paid yet (server lib/hostGrace.ts), nor a home
  // whose every room the host marked full (let outside the app).
  const roomsFull = stayRooms.length > 0 && !stayRooms.some(roomOpen);
  const available = ex.available !== false && stay.bookingsPaused !== true && !roomsFull;
  const pricedRows = (v: unknown) =>
    Array.isArray(v)
      ? (v as { name?: string; price?: number; unit?: string }[])
          .filter((x) => x && x.name)
          .map((x) => ({ name: String(x.name), price: Number(x.price) || 0, unit: x.unit }))
      : [];
  const meals = pricedRows(ex.meals);
  const recommended = Array.isArray(ex.recommended_drivers) ? (ex.recommended_drivers as string[]) : [];
  const price = unpriced ? undefined : { amount: priceLabel, unit: priceUnit };
  const heroPrice = price && lead?.from ? { ...price, amount: `${t('agFrom')} ${priceLabel}` } : price;

  // The book bar (with share and like) shows unless this is the host's own view or the stay is not open.
  const barShown = !(ownerView || !available);
  const share = () =>
    void Share.share({ title: stay.name, message: `${stay.name}\n${WEB_BASE}/listing/${encodeURIComponent(stay.id)}` });

  // A homestay with its own host is a request the host accepts first; a team-run one books at once.
  const asksHost = !!stay.providerId && stay.providerId !== 'admin-seed-provider';

  return (
    <Screen edges="none">
      <DetailPage
        sticky={
          !barShown ? undefined : <StickyPriceCard
            price={price ?? { text: t('noPriceSet') }}
            ctaLabel={t('ctaBookNow')}
            onPress={goBook}
            disabled={unpriced}
            warning={datesTaken ? t('datesTakenShort') : undefined}
            onShare={share}
            liked={liked}
            onToggleSave={onToggleSave}
          />
        }
      >
        {browsing ? <BusinessBrowseNote /> : null}
        {ownPreview ? <OwnListingPreview viewAs={viewAs} onChange={setViewAs} /> : null}
        {stay.notLive ? <NotLiveNotice /> : null}
        <DetailHero
          photos={photos}
          title={stay.name}
          category={t('categoryHomestays')}
          location={stay.area}
          price={heroPrice}
          verified={verified}
          member={stay.providerMember === true}
          memberNo={stay.memberNo}
          liked={liked}
          // Like and share live in the book bar; up here only when there is no bar.
          onToggleSave={barShown ? undefined : onToggleSave}
          onShare={barShown ? undefined : share}
          audioAbout={stay.description ?? ""}
          fallbackRoute="/category/homestay"
          rating={summary?.count ? summary.average : stay.rating}
          reviewCount={summary?.count ?? stay.reviews}
          onDirections={typeof stay.latitude === 'number' && typeof stay.longitude === 'number'
            ? () => void openDirections({ latitude: stay.latitude as number, longitude: stay.longitude as number, label: `${stay.name}, ${stay.area}` },
              { unavailable: t('contactUnavailable'), failed: t('contactFailed') })
            : undefined}
        />

        <DetailBody>
          {/* The website's lines under the price: unavailable, or what sending a request costs. */}
          {ownerView ? null : !available ? (
            <View style={{ marginHorizontal: 16 }}><UnavailableNotice roomsFull={roomsFull} /></View>
          ) : (
            <AgText variant="small" style={{ marginHorizontal: 16 }}>{`${t('b3AskFee')} ${t('b3NumLater')}`}</AgText>
          )}
          {/* "See the host's page" and home delivery first, as on the website. */}
          {ownerView ? null : (
            <ListingHostLinks listingId={stay.id} place={stay.name} type="homestay" hostPagePath={stay.hostPagePath} extras={ex} />
          )}
          <AboutSection
            label={t('detailAbout')}
            title={stay.name}
            about={stay.description}
            tags={stay.tags?.length ? stay.tags : stay.chips}
          />
          {stayImages.length ? <PhotosSection images={stayImages} /> : null}
          {offers.length ? <OffersSection offers={offers} title={t('detailOffersTitle')} /> : null}
          {/* Website order: the grouped gallery, then rooms and food. */}
          {stayImages.length ? <StayGallerySection images={stayImages} kinds={photoKindsFrom(ex.photo_kinds)} /> : null}
          <RoomsFoodSection rooms={stayRooms} meals={meals} />
          {host.known ? <HostSection host={host} photo={fixMediaUrl(host.avatar) || undefined} location={stay.area} extras={ex} /> : null}
          {recommended.length ? <RecommendedDriversSection ids={recommended} /> : null}
          {typeof stay.latitude === 'number' && typeof stay.longitude === 'number' ? (
            <LocationSection
              latitude={stay.latitude}
              longitude={stay.longitude}
              label={`${stay.name}, ${stay.area}`}
              verified={stay.locationVerified}
            />
          ) : null}


          <ReviewsSection
            reviews={reviews}
            count={summary?.count ?? stay.reviews}
            average={summary?.count ? summary.average : stay.rating}
            myUserId={state.user.id}
            signedIn={state.signedIn}
            stayRequired={stayRequired}
            onWrite={() => (state.signedIn ? setReviewOpen(true) : router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}` as never))}
            onReportReview={(r, name) => setReportTarget({ type: 'review', id: r.id, authorId: r.user_id, authorName: name })}
            onReportListing={() => setReportTarget({ type: 'listing', id: stay.id })}
          />
        </DetailBody>
      </DetailPage>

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
        existing={reviews.find((r) => r.user_id === state.user.id) ?? null}
        onRemoved={reloadReviews}
        onNeedsPass={() => router.push(`/pass?next=${encodeURIComponent(here)}` as never)}
        onNeedsAccount={() => router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}` as never)}
      />
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
});
