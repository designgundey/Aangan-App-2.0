import { useLocalSearchParams, useRouter } from 'expo-router';
import { Receipt } from 'phosphor-react-native';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, View } from 'react-native';

import { BusinessModeNotice, ListingHostLinks, PrimaryButton, ReportSheet, ReviewSheet, Screen, ScreenHeader, Touch, Txt, useToast } from '@/components';
import type { ReportTarget } from '@/components';
import {
  AboutSection,
  ActionCard,
  DetailBody,
  DetailHero,
  DetailPage,
  DetailSection,
  HostSection,
  LocationSection,
  RecommendedDriversSection,
  RoomsFoodSection,
  UnavailableNotice,
  OffersSection,
  PhotosSection,
  ReviewsSection,
  SectionHead,
  StayGallerySection,
  StickyPriceCard,
} from '@/components/listingDetail';
import { useDatesTaken } from '@/data/useAvailability';
import { useReviews } from '@/data/useReviews';
import { useStay } from '@/data/useStays';
import { formatDateLong, inr, nightsBetween, toSearchParams, queryFromParams } from '@/data/search';
import { ApiError } from '@/api/client';
import { useI18n } from '@/i18n';
import { useAudience } from '@/lib/audience';
import { WEB_BASE } from '@/lib/legal';
import { hostFor, offersFor } from '@/lib/listingMeta';
import { openDirections } from '@/lib/contact';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { photoKindsFrom } from '@/lib/photoGroups';
import { guestsNightsLabel } from '@/lib/pricing';
import { bookingTotal, roomsOf, type BookItem } from '@/lib/bookingForm';
import { roomOpen, roomPerPerson } from '@/lib/roomFit';
import { stayPrice } from '@/lib/stayPrice';
import { useOptimisticSaved } from '@/state/useOptimisticSaved';
import { useStore } from '@/state/store';
import { radius, touch } from '@/theme';
import { askToSwitch, BusinessBrowseNote, OwnListingPreview, useAgStyles, useAg, type Ag, type ViewAs } from '@/ag';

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

  // The host's price for the requested nights, settled with the host directly: the first open
  // room's night (as the booking screen opens on it), else the per-person rate (lib/bookingForm.ts).
  const guestCount = query.adults + query.children;
  const bookItem: BookItem = { type: 'homestay', price: stay.pricePerNight, extras: stay.extras as Record<string, any> };
  const stayRooms = roomsOf(bookItem);
  const firstRoom = stayRooms.find(roomOpen);
  const hostTotal = bookingTotal(bookItem, { check_in: query.checkIn, check_out: query.checkOut, guests: guestCount, notes: '', room: firstRoom?.name });
  const stayFacts = guestsNightsLabel(guestCount, nights, {
    guest: t('guestOne'),
    guests: t('guests').toLowerCase(),
    night: t('night'),
    nights: t('nights'),
  });
  // The price it leads with, the same as its card (lib/stayPrice.ts): the cheapest open room per room
  // per night (per person when every room is), else the per-person rate.
  const lead = stayPrice(bookItem);
  // A host who has not set a price yet. Booking it would reserve nights at ₹0.
  const unpriced = !lead;
  const goBook = () => {
    if (ownPreview) { toast.show('info', t('bgPreviewBook')); return; }
    if (browsing && askToSwitch('book')) return;
    router.push(`/book/${stay.id}?${toSearchParams(query)}` as never);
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

  const share = () =>
    void Share.share({ title: stay.name, message: `${stay.name}\n${WEB_BASE}/listing/${encodeURIComponent(stay.id)}` });

  // A homestay with its own host is a request the host accepts first; a team-run one books at once.
  const asksHost = !!stay.providerId && stay.providerId !== 'admin-seed-provider';

  return (
    <Screen edges="none">
      <DetailPage
        sticky={
          ownerView || !available ? undefined : <StickyPriceCard
            price={price ?? { text: t('noPriceSet') }}
            ctaLabel={asksHost ? t('ctaRequestToBook') : t('ctaBookNow')}
            onPress={goBook}
            disabled={unpriced}
            warning={datesTaken ? t('datesTakenShort') : undefined}
          />
        }
      >
        {browsing ? <BusinessBrowseNote /> : null}
        {ownPreview ? <OwnListingPreview viewAs={viewAs} onChange={setViewAs} /> : null}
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
          onToggleSave={onToggleSave}
          onShare={share}
          fallbackRoute="/category/homestay"
          rating={summary?.count ? summary.average : stay.rating}
          reviewCount={summary?.count ?? stay.reviews}
          onDirections={typeof stay.latitude === 'number' && typeof stay.longitude === 'number'
            ? () => void openDirections({ latitude: stay.latitude as number, longitude: stay.longitude as number, label: `${stay.name}, ${stay.area}` },
              { unavailable: t('contactUnavailable'), failed: t('contactFailed') })
            : undefined}
        />

        <DetailBody>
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

          {/* ── Reserve ───────────────────────────────────────────────────── */}
          {ownerView ? null : (
          <DetailSection tone="white">
            <SectionHead
              label={t('detailReserveLabel')}
              title={unpriced ? t('noPriceSet') : `${lead?.from ? `${t('agFrom')} ` : ''}${priceLabel} ${priceUnit}`}
            />
            {available ? null : <View style={{ marginTop: 32 }}><UnavailableNotice roomsFull={roomsFull} /></View>}
            {available ? (
            <ActionCard>
              <View style={styles.fieldRow}>
                <Field label={t('detailCheckIn')} value={formatDateLong(query.checkIn)} onPress={goBook} />
                <Field label={t('detailCheckOut')} value={formatDateLong(query.checkOut)} onPress={goBook} />
              </View>
              <Field label={t('detailGuests')} value={String(guestCount)} onPress={goBook} style={{ marginTop: 16 }} />

              <View style={styles.priceBox}>
                <View style={styles.row}>
                  <Receipt size={14} color={c.ink7} />
                  <Txt font="bodyBold" size={11} color={c.ink7} letterSpacing={1.4}>
                    {t('detailPriceDetails')}
                  </Txt>
                </View>
                {unpriced ? (
                  <Txt size={14} color={c.inkStrong} style={{ marginTop: 12 }}>
                    {t('askHostPrice')}
                  </Txt>
                ) : (
                  <>
                    <View style={[styles.between, { marginTop: 12 }]}>
                      <Txt size={14} color={c.inkStrong} style={{ flex: 1 }}>
                        {firstRoom
                          ? `${firstRoom.name} · ${inr(Number(firstRoom.price) || 0)}${roomPerPerson(firstRoom) ? ` ${t('bkPerPersonShort')}` : ''} × ${nights}`
                          : `${inr(stay.pricePerNight)} × ${guestCount} × ${nights}`}
                      </Txt>
                      <Txt font="bodyBold" size={14} color={c.inkStrong}>
                        {inr(hostTotal)}
                      </Txt>
                    </View>
                    <Txt size={12} lineHeight={17} color={c.ink7} style={{ marginTop: 4 }}>
                      {stayFacts} · {t('paidToHostNote')}
                    </Txt>
                  </>
                )}
                {datesTaken ? (
                  <Txt font="bodyBold" size={12} color={c.fail} style={{ marginTop: 8 }}>
                    {t('datesTakenShort')}
                  </Txt>
                ) : null}
                <View style={styles.divider} />
                <Txt font="bodyBold" size={14} color={c.r}>
                  {t('detailFree')}
                </Txt>
                <Touch accessibilityRole="link" onPress={() => router.push('/legal' as never)} style={{ marginTop: 2, alignSelf: 'flex-start', minHeight: touch, justifyContent: 'center' }}>
                  <Txt font="bodySemi" size={12} color={c.r} style={{ textDecorationLine: 'underline' }}>
                    {t('detailFeesLink')}
                  </Txt>
                </Touch>
              </View>

              <PrimaryButton label={asksHost ? t('ctaRequestToBook') : t('ctaBookNow')} arrow onPress={goBook} disabled={unpriced} style={{ marginTop: 16 }} />
              {/* Contact and the exact pin unlock only once a booking is confirmed. */}
              <Txt size={12} lineHeight={18} color={c.ink7} center style={{ marginTop: 12 }}>
                {t('bookingPrivacyBody')}
              </Txt>
            </ActionCard>
            ) : null}
          </DetailSection>
          )}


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

function Field({ label, value, onPress, style }: { label: string; value: string; onPress: () => void; style?: object }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <View style={[{ flex: 1 }, style]}>
      <Txt font="bodySemi" size={12} color={c.inkStrong} style={{ marginBottom: 6 }}>
        {label}
      </Txt>
      <Touch accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={onPress} style={styles.field}>
        <Txt size={14} color={c.inkStrong} numberOfLines={1}>
          {value}
        </Txt>
      </Touch>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  fieldRow: { flexDirection: 'row', gap: 12 },
  field: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.input,
  },
  priceBox: {
    marginTop: 20,
    padding: 16,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.card,
  },
  divider: { height: 1, backgroundColor: c.hairline, marginVertical: 14 },
});
