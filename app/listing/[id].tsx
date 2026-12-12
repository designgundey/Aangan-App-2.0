import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import { getListing } from '@/api/endpoints';
import type { ListingDTO } from '@/api/types';
import { ListingHostLinks, ReportSheet, ReviewSheet, Screen, ScreenHeader, Txt, useToast } from '@/components';
import type { ReportTarget } from '@/components';
import {
  AboutSection,
  BestTimeSection,
  ContactSection,
  DetailBody,
  DetailHero,
  DetailPage,
  DriverSection,
  GuideSection,
  ServicesSection,
  PriceListSection,
  OwnerSection,
  RecommendedDriversSection,
  UnavailableNotice,
  HighlightsSection,
  NotLiveNotice,
  PhotoCredit,
  TicketBox,
  LocationSection,
  NearbySection,
  OffersSection,
  PhotosSection,
  ReviewsSection,
  RoutesSection,
  StickyDirections,
  StickyPriceCard,
  VisitInfoSection,
} from '@/components/listingDetail';
import { behaviourFor } from '@/data/listingKind';
import { inr } from '@/data/search';
import { useReviews } from '@/data/useReviews';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import { cafeForTwo } from '@/lib/cafePrice';
import { addToCalendar, eventDateOf } from '@/lib/calendar';
import { callProvider, canContact, openDirections, whatsappProvider } from '@/lib/contact';
import { useAudience } from '@/lib/audience';
import { WEB_BASE } from '@/lib/legal';
import { offersFor, routesFor, spotInfoFor, stayImagesFor } from '@/lib/listingMeta';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { formatVehicleNumber } from '@/lib/vehicle';
import { useOptimisticSaved } from '@/state/useOptimisticSaved';
import { useStore } from '@/state/store';
import { AgText, askToSwitch, BusinessBrowseNote, OwnListingPreview, useAgStyles, useAg, type Ag, type ViewAs } from '@/ag';
import { showsVerified } from '@/lib/verified';

const CATEGORY: Record<string, StringKey> = {
  homestay: 'categoryHomestays',
  driver: 'categoryDriver',
  guide: 'categoryGuide',
  shop: 'categoryShop',
  cafe: 'categoryCafe',
  event: 'categoryEvent',
  spot: 'categorySpot',
  biodiversity: 'categoryBiodiversity',
};

/**
 * One detail screen for every kind of listing except homestays, laid out exactly as the website's
 * /listing/:id (frontend/src/pages/ListingDetail.tsx): which sections a type gets, and in what
 * order, follows that page line for line.
 *
 * Homestays keep `/stay/[id]`, which carries the search's dates and guests into booking; it is
 * built from the same sections.
 */
export default function ListingDetail() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  // A driver opened from Find a ride carries where from, where to and the day into booking.
  const { id, from: rideFrom, to: rideTo, in: rideDay, out: tripEnd, guests: tripGuests, adults: tripAdults } =
    useLocalSearchParams<{ id: string; from?: string; to?: string; in?: string; out?: string; guests?: string; adults?: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { state, toggleSaved } = useStore();
  const { side } = useAudience();

  const [item, setItem] = useState<ListingDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { reviews, summary, reload: reloadReviews, stayRequired } = useReviews(id);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [viewAs, setViewAs] = useState<ViewAs>('owner');
  const toast = useToast();
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);
    setError(null);
    getListing(id, controller.signal)
      .then((dto) => !cancelled && setItem(dto))
      .catch((err: Error) => {
        if (cancelled || controller.signal.aborted) return;
        setError(err instanceof ApiError && err.status === 404 ? t('listingGone') : err.message);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [id, t]);

  // A homestay belongs on the search-aware screen, which owns dates and guests.
  useEffect(() => {
    if (item?.type === 'homestay') router.replace(`/stay/${item.id}` as never);
  }, [item, router]);

  const saved = state.savedIds.includes(id ?? '');
  const [liked, setLiked] = useOptimisticSaved(saved);
  const onSave = useCallback(async () => {
    setLiked(!liked);
    try {
      await toggleSaved(id ?? '');
    } catch (err) {
      setLiked(saved);
      if (err instanceof ApiError && err.isSupportRequired) router.push('/pass');
      else if (err instanceof ApiError && err.isAuth) router.push('/(onboarding)/login');
    }
  }, [id, toggleSaved, router, liked, saved, setLiked]);

  if (loading || (item && item.type === 'homestay')) {
    return (
      <Screen>
        <ScreenHeader />
        <View style={styles.centre}>
          <ActivityIndicator color={c.r} />
        </View>
      </Screen>
    );
  }

  if (error || !item) {
    return (
      <Screen>
        <ScreenHeader />
        <View style={styles.centre}>
          <Txt size={13} lineHeight={20} color={c.inkMuted} center>
            {error ?? t('listingGone')}
          </Txt>
        </View>
      </Screen>
    );
  }

  // On the business side a host's own listing opens as a preview ("View as" Your view / Guest view);
  // anyone else's opens to look at, and Book asks to switch to Traveller (the website's
  // ListingDetail, 2026-11-27).
  const ownPreview = side === 'business' && !!state.provider?.id && item.provider_id === state.provider.id;
  const browsing = side === 'business' && !ownPreview;
  const ownerView = ownPreview && viewAs === 'owner';

  const type = item.type;
  const behaviour = behaviourFor(type);
  // A host who switched availability off takes no bookings (the server refuses them too).
  // Off when the host switched availability off, or their free start is used up and not paid yet
  // (server lib/hostGrace.ts); the page stays up either way.
  const available = (item.extras as Record<string, unknown> | undefined)?.available !== false && item.bookings_paused !== true;
  const bookable = !ownerView && available && behaviour.kind === 'book';
  const reservable = !ownerView && behaviour.kind === 'book';
  const contactable = !ownPreview && behaviour.kind === 'contact';
  const isSpot = type === 'spot';
  const isDriver = type === 'driver';
  const isGuide = type === 'guide';
  const extras = (item.extras ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : '');

  const cover = fixMediaUrl(item.image) || undefined;
  const images = stayImagesFor(item).map((u) => fixMediaUrl(u)).filter((u): u is string => !!u);
  const photos = [...new Set([cover, ...images].filter((u): u is string => !!u))];
  const offers = offersFor(item);
  const spot = spotInfoFor(item);
  const routes = routesFor(item);
  const eventDate = eventDateOf(item);
  const bestTime = text(extras.best_time);
  const spotted = Array.isArray(extras.spotted) ? extras.spotted.filter((s): s is string => typeof s === 'string') : [];
  const hasPin = typeof item.latitude === 'number' && typeof item.longitude === 'number';

  // "Tenzing - Local Taxi Driver": the headings want the person, not the role.
  const driverName = (item.title || '').split(/\s+[-–]\s+/)[0].trim();
  // Drivers and guides are priced by the day (website ListingDetail common.per_day).
  const unit = type === 'driver' || type === 'guide' ? t('perDay') : ` ${t('detailOnwards')}`;
  // A cafe: a meal for two from its whole menu, not its cheapest dish (website lib/cafePrice.ts).
  const forTwo = cafeForTwo(item);
  const price = forTwo > 0 ? { amount: inr(forTwo), unit: ` ${t('agForTwo')}` } : item.price > 0 ? { amount: inr(item.price), unit } : undefined;
  const photoCredit = isSpot ? text(extras.photo_credit) : '';
  const driverChips = [
    text(extras.car_model) || text(extras.vehicle),
    text(extras.vehicle_type),
    text(extras.vehicle_number) ? formatVehicleNumber(text(extras.vehicle_number)) : '',
    Number(extras.seats) > 0 ? t('profileSeats', { count: Number(extras.seats) }) : '',
  ].filter(Boolean);
  const priceList = (v: unknown) =>
    Array.isArray(v)
      ? (v as { name?: string; price?: number; unit?: string }[])
          .filter((x) => x && x.name)
          .map((x) => ({ name: String(x.name), price: Number(x.price) || 0, unit: x.unit, photo: typeof (x as { photo?: unknown }).photo === 'string' ? (x as { photo: string }).photo : undefined }))
      : [];
  const services = Array.isArray(extras.services)
    ? (extras.services as { name?: string; price?: number; unit?: string }[])
        .filter((x) => x && x.name)
        .map((x) => ({ name: String(x.name), price: Number(x.price) || 0, unit: x.unit }))
    : [];

  const labels = { unavailable: t('contactUnavailable'), failed: t('contactFailed') };
  const place = { latitude: item.latitude, longitude: item.longitude, label: `${item.title}, ${item.location}` };
  const directions = () => void openDirections(place, labels);
  const goBook = () => {
    if (ownPreview) { toast.show('info', t('bgPreviewBook')); return; }
    if (browsing && askToSwitch('book')) return;
    // Find a ride's From, To and day go on to the booking screen, which picks the matching route.
    const q = new URLSearchParams();
    if (type === 'driver' && rideFrom && rideFrom !== 'categories') q.set('from', String(rideFrom));
    if (type === 'driver' && rideTo) q.set('to', String(rideTo));
    if (rideDay) q.set('in', String(rideDay));
    if (tripEnd) q.set('out', String(tripEnd));
    const people = tripGuests || tripAdults;
    if (people) q.set('guests', String(people));
    const qs = q.toString();
    router.push(`/book/${item.id}${qs ? `?${qs}` : ''}` as never);
  };
  const share = () =>
    void Share.share({ title: item.title, message: `${item.title}\n${WEB_BASE}/listing/${encodeURIComponent(item.id)}` });

  const contactTitle =
    type === 'shop' ? t('ctaVisitShop') : type === 'cafe' ? t('ctaVisitCafe') : t('ctaJoinEvent');

  // The book bar carries share and like when it is the bookable kind; otherwise they stay up top.
  const barHasActions = !(ownerView || (reservable && !available)) && bookable;
  const sticky = ownerView || (reservable && !available) ? undefined : bookable ? (
    <StickyPriceCard price={price} ctaLabel={t(behaviour.ctaKey)} onPress={goBook}
      onShare={share} liked={liked} onToggleSave={() => void onSave()} />
  ) : price ? (
    <StickyPriceCard price={price} ctaLabel={t('getDirections')} onPress={directions} />
  ) : (
    <StickyDirections onPress={directions} />
  );

  return (
    <Screen edges="none">
      <DetailPage sticky={sticky}>
        {browsing ? <BusinessBrowseNote /> : null}
        {ownPreview ? <OwnListingPreview viewAs={viewAs} onChange={setViewAs} /> : null}
        {item.not_live ? <NotLiveNotice /> : null}
        <DetailHero
          photos={photos}
          title={item.title}
          category={t(CATEGORY[type] ?? 'categorySpot')}
          location={item.location}
          price={price}
          verified={showsVerified(item)}
          member={item.provider_member === true}
          memberNo={item.member_no}
          liked={liked}
          onToggleSave={barHasActions ? undefined : () => void onSave()}
          onShare={barHasActions ? undefined : share}
          audioAbout={item.description ?? ""}
          fallbackRoute={`/category/${type}`}
          rating={item.rating}
          reviewCount={item.review_count}
          onDirections={directions}
        />

        <DetailBody>
          {photoCredit ? <PhotoCredit credit={photoCredit} source={text(extras.photo_source)} /> : null}
          {/* Places to visit: the entry ticket box (website TicketBox). */}
          {isSpot || type === 'biodiversity' ? (
            <TicketBox price={Number(item.price) || 0} entryFee={spot.entryFee && !(Number(item.price) > 0) ? spot.entryFee : undefined} />
          ) : null}
          {/* The website's lines under the price: unavailable, or what sending a request costs. */}
          {reservable && !available ? <View style={{ marginHorizontal: 16 }}><UnavailableNotice /></View> : null}
          {bookable ? <AgText variant="small" style={{ marginHorizontal: 16 }}>{`${t('b3AskFee')} ${t('b3NumLater')}`}</AgText> : null}
          {/* "See the host's page" and home delivery first, as on the website. */}
          {ownerView ? null : (
            <ListingHostLinks listingId={item.id} place={item.title} type={type} hostPagePath={item.host_page_path} extras={extras} />
          )}
          <AboutSection
            label={isDriver ? t('detailAboutDriver') : isGuide ? t('detailAboutGuide') : t('detailAbout')}
            title={item.title}
            about={item.description}
            tags={item.tags ?? []}
          />

          {/* A curated spot leads with why it's worth the trip, before the photos. */}
          {isSpot && spot.highlights.length > 0 ? <HighlightsSection highlights={spot.highlights} /> : null}

          {/* Drivers get their portrait and routes instead of a place gallery. */}
          {/* Drivers show the car photos they uploaded (6 are required to go live); same as the website. */}
          {images.length > 0 ? <PhotosSection images={images} title={isDriver ? t('detailCarPhotosTitle') : undefined} /> : null}

          {isSpot && spot.has ? (
            <VisitInfoSection
              facts={{ timings: spot.timings, entryFee: spot.entryFee, bestTime: spot.bestTime, altitude: spot.altitude }}
              howToReach={spot.howToReach}
            />
          ) : null}

          {type !== 'biodiversity' && !(isSpot && spot.highlights.length > 0) && offers.length > 0 ? (
            <OffersSection
              offers={offers}
              title={(isDriver || isGuide) && driverName ? t('detailOffersBy', { name: driverName }) : t('detailOffersTitle')}
            />
          ) : null}

          {isDriver ? (
            <DriverSection
              name={item.title}
              photo={cover}
              verified={showsVerified(item)}
              about={item.description}
              chips={driverChips}
              extras={extras}
            />
          ) : null}

          {isGuide ? (
            <GuideSection
              name={text(extras.host_name) || item.title}
              photo={fixMediaUrl(text(extras.host_avatar)) || cover}
              verified={showsVerified(item)}
              extras={extras}
            />
          ) : null}
          {isGuide ? <ServicesSection services={services} /> : null}

          {type === 'cafe' || type === 'shop' ? (
            <PriceListSection
              kind={type === 'cafe' ? 'menu' : 'goods'}
              rows={priceList(type === 'cafe' ? extras.menu : extras.goods)}
              homeDelivery={extras.home_delivery === true && item.bookings_paused !== true}
              capacity={Number(extras.capacity) || 0}
              shopKind={type === 'shop' && typeof extras.shop_kind === 'string' ? extras.shop_kind : undefined}
            />
          ) : null}
          {type === 'cafe' || type === 'shop' ? (
            <OwnerSection title={item.title} verified={showsVerified(item)} extras={extras} />
          ) : null}
          {(type === 'cafe' || type === 'shop') && Array.isArray(extras.recommended_drivers) && extras.recommended_drivers.length ? (
            <RecommendedDriversSection ids={extras.recommended_drivers as string[]} />
          ) : null}

          {type === 'event' && bestTime ? <BestTimeSection bestTime={bestTime} /> : null}

          {isDriver && routes.length > 0 ? <RoutesSection routes={routes} /> : null}

          {!isDriver && !isGuide && hasPin ? (
            <LocationSection
              latitude={item.latitude as number}
              longitude={item.longitude as number}
              label={place.label}
              verified={Boolean(extras.location_verified)}
              spotted={type === 'biodiversity' ? spotted : undefined}
            />
          ) : null}

          {/* A place to visit leads on to stays and drivers near it, and to the guides. */}
          {type === 'spot' || type === 'event' || type === 'biodiversity' ? <NearbySection item={item} /> : null}

          {contactable ? (
            <ContactSection
              title={contactTitle}
              note={type === 'event' ? t('detailEventNote') : t('detailPlaceNote')}
              canCall={canContact(item.provider_phone) && item.provider_phone_locked !== true}
              callLabel={type === 'event' ? t('detailCallOrganizer') : t('detailCallNow')}
              onCall={() => void callProvider(item.provider_phone, labels)}
              onWhatsApp={() =>
                void whatsappProvider(item.provider_phone, t('waMessageEnquiry', { title: item.title }), labels)
              }
              onCalendar={eventDate ? () => void addToCalendar(item, t('contactFailed')) : undefined}
              onDirections={directions}
            />
          ) : null}


          <ReviewsSection
            reviews={reviews}
            count={summary?.count ?? item.review_count ?? 0}
            average={summary?.count ? summary.average : item.rating || 0}
            myUserId={state.user.id}
            signedIn={state.signedIn}
            stayRequired={stayRequired}
            onWrite={() => (state.signedIn ? setReviewOpen(true) : router.push(`/(onboarding)/login?next=${encodeURIComponent(`/listing/${item.id}`)}` as never))}
            onReportReview={(r, name) => setReportTarget({ type: 'review', id: r.id, authorId: r.user_id, authorName: name })}
            onReportListing={() => setReportTarget({ type: 'listing', id: item.id })}
          />
        </DetailBody>
      </DetailPage>

      <ReportSheet
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onBlocked={reloadReviews}
        onNeedsAccount={() => router.push('/(onboarding)/login')}
      />
      <ReviewSheet
        listingId={item.id}
        listingTitle={item.title}
        visible={reviewOpen}
        onClose={() => setReviewOpen(false)}
        onPosted={reloadReviews}
        existing={reviews.find((r) => r.user_id === state.user.id) ?? null}
        onRemoved={reloadReviews}
        onNeedsPass={() => router.push('/pass')}
        onNeedsAccount={() => router.push('/(onboarding)/login')}
      />
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
});
