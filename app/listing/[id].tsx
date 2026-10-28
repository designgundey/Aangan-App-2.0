import { useLocalSearchParams, useRouter } from 'expo-router';
import { Heart } from 'phosphor-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { ApiError, isApiEnabled } from '@/api/client';
import { getListing } from '@/api/endpoints';
import type { ListingDTO } from '@/api/types';
import {
  Card,
  Chip,
  ContactActions,
  LocationCard,
  Photo,
  PrimaryButton,
  Rating,
  ReportSheet,
  ReviewSheet,
  Screen,
  ScreenHeader,
  Slab,
  Touch,
  Txt,
} from '@/components';
import type { ReportTarget } from '@/components';
import { behaviourFor, hasPremises } from '@/data/listingKind';
import { inr } from '@/data/search';
import { useReviews } from '@/data/useReviews';
import { useI18n } from '@/i18n';
import { formatVehicleNumber } from '@/lib/vehicle';
import { addToCalendar, eventDateOf } from '@/lib/calendar';
import { useOptimisticSaved } from '@/state/useOptimisticSaved';
import { useStore } from '@/state/store';
import { useNavClearance } from '@/components/useNavClearance';
import { colors, radius, readingMax } from '@/theme';

/**
 * One detail screen for every kind of listing.
 *
 * Six of the seven types had nowhere to go at all: a café, a shop, an event, a tourist spot and a
 * species were cards in a list and nothing more, and `app/eat.tsx` contained no navigation
 * whatsoever. The website has always had a single `/listing/:id` serving all of them, with the
 * call to action switching by type — which is also why the app ended up inventing a
 * seat-reservation flow for jeeps: every card said "Book".
 *
 * What each type can do lives in `data/listingKind.ts`, mirroring the website's `cta.ts`.
 *
 * Homestays keep their own screen. `/stay/[id]` carries the search — dates, guests, rooms — that
 * the booking flow needs, and a homestay reached from a search result should not lose it. This
 * screen sends them there rather than growing a second, date-blind booking path.
 */
export default function ListingDetail() {
  const navClear = useNavClearance();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { state, toggleSaved } = useStore();

  const [item, setItem] = useState<ListingDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { reviews, summary, reload: reloadReviews } = useReviews(id);
  const [reviewOpen, setReviewOpen] = useState(false);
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
          <ActivityIndicator color={colors.green} />
        </View>
      </Screen>
    );
  }

  if (error || !item) {
    return (
      <Screen>
        <ScreenHeader />
        <View style={styles.centre}>
          <Txt size={13} lineHeight={20} color={colors.textMuted} center>
            {error ?? t('listingGone')}
          </Txt>
        </View>
      </Screen>
    );
  }

  const behaviour = behaviourFor(item.type);
  const area = item.location?.split(',')[0]?.trim() || item.location;
  const eventDate = eventDateOf(item);
  const extras = (item.extras ?? {}) as Record<string, unknown>;
  const vehicleName = typeof extras.vehicle === 'string' ? extras.vehicle : '';
  const plate = typeof extras.vehicle_number === 'string' ? formatVehicleNumber(extras.vehicle_number) : '';

  const place = {
    latitude: item.latitude,
    longitude: item.longitude,
    label: `${item.title}, ${item.location}`,
  };

  return (
    <Screen>
      <ScreenHeader
        title={item.title}
        right={
          <Touch
            accessibilityRole="button"
            accessibilityLabel={liked ? t('unsaveStay') : t('saveStay')}
            onPress={() => void onSave()}
            style={styles.heart}
          >
            <Heart size={23} weight={liked ? 'fill' : 'regular'} color={liked ? '#ED4956' : colors.ink} />
          </Touch>
        }
      />

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Photo uri={item.image} label={item.title} height={220} radius={radius.card} />

        <View style={styles.head}>
          <Txt font="displayBlack" size={23} lineHeight={27} style={{ letterSpacing: -0.4 }}>
            {item.title}
          </Txt>
          <View style={styles.metaRow}>
            <Txt size={12.5} color={colors.textMuted} style={{ flex: 1 }}>
              {[area, item.provider_verified ? t('verified') : null].filter(Boolean).join(' · ')}
            </Txt>
            {summary && summary.count > 0 ? (
              <Rating value={summary.average} newLabel={t('ratingNew')} />
            ) : null}
          </View>
        </View>

        {item.tags?.length ? (
          <View style={styles.chipRow}>
            {item.tags.slice(0, 6).map((c) => (
              <Chip key={c} label={c} />
            ))}
          </View>
        ) : null}

        {item.description ? (
          <Txt size={13.5} lineHeight={21} color={colors.textBody} style={{ marginTop: 14 }}>
            {item.description}
          </Txt>
        ) : null}

        {/* Only where a price means something. A tourist spot has none, and inventing one is
            exactly the habit this app is being cured of. */}
        {behaviour.unitKey && item.price > 0 ? (
          <Card style={styles.priceCard}>
            <View style={{ flex: 1 }}>
              <Slab size={9.5}>{t('paidToHostLabel')}</Slab>
              <Txt size={11.5} lineHeight={17} color={colors.textMuted} style={{ marginTop: 3 }}>
                {t('paidToHostNoteGeneric')}
              </Txt>
            </View>
            <Txt font="displayBlack" size={19}>
              {inr(item.price)}
              <Txt size={11} color={colors.textFaint}>
                {t(behaviour.unitKey)}
              </Txt>
            </Txt>
          </Card>
        ) : null}

        {/* What a driver drives and its plate, as the host gave them at signup. The plate photo in
            their verification is what backs the number up. */}
        {item.type === 'driver' && (vehicleName || plate) ? (
          <Card style={styles.whenCard}>
            {vehicleName ? (
              <>
                <Slab size={9.5}>{t('vehicleLabel')}</Slab>
                <Txt font="bodyBold" size={14} style={{ marginTop: 4 }}>
                  {vehicleName}
                </Txt>
              </>
            ) : null}
            {plate ? (
              <>
                <Slab size={9.5} style={{ marginTop: vehicleName ? 12 : 0 }}>
                  {t('vehicleNumberLabel')}
                </Slab>
                <Txt font="bodyBold" size={14} style={{ marginTop: 4, letterSpacing: 1 }}>
                  {plate}
                </Txt>
              </>
            ) : null}
          </Card>
        ) : null}

        {eventDate ? (
          <Card style={styles.whenCard}>
            <Slab size={9.5}>{t('whenLabel')}</Slab>
            <Txt font="bodyBold" size={14} style={{ marginTop: 4 }}>
              {eventDate.toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </Txt>
          </Card>
        ) : null}

        {/* A heading over a card that draws nothing is an orphan, so both need a pin. */}
        {hasPremises(item.type) &&
        typeof item.latitude === 'number' &&
        typeof item.longitude === 'number' ? (
          <View style={{ marginTop: 20 }}>
            <Slab style={{ marginBottom: 9 }}>{t('locationTitle')}</Slab>
            <LocationCard
              latitude={item.latitude}
              longitude={item.longitude}
              label={place.label}
              verified={Boolean((item.extras as Record<string, unknown> | undefined)?.location_verified)}
            />
          </View>
        ) : null}

        {/* The introduction. A driver has no premises to walk to, so directions are dropped for
            them rather than sending a traveller to a railway station car park. */}
        <View style={{ marginTop: 20 }}>
          <Slab style={{ marginBottom: 4 }}>{t(behaviour.contactTitleKey)}</Slab>
          <Txt size={12} lineHeight={18} color={colors.textFaint} style={{ marginBottom: 12 }}>
            {t(behaviour.contactNoteKey)}
          </Txt>
          <ContactActions
            phone={item.provider_phone}
            locked={item.provider_phone_locked === true}
            subject={item.title}
            place={place}
            showDirections={hasPremises(item.type)}
          />
        </View>

        {item.type === 'homestay' ? (
          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('planAroundStay')}
            onPress={() => router.push(`/plan?stay=${item.id}` as never)}
            style={styles.calendarBtn}
          >
            <Txt font="bodyBold" size={13.5} color={colors.text} center>
              🗺 {t('planAroundStay')}
            </Txt>
          </Touch>
        ) : null}

        {eventDate ? (
          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('addToCalendar')}
            onPress={() => void addToCalendar(item, t('contactFailed'))}
            style={styles.calendarBtn}
          >
            <Txt font="bodyBold" size={13.5} color={colors.text} center>
              {t('addToCalendar')}
            </Txt>
          </Touch>
        ) : null}

        <View style={{ marginTop: 24 }}>
          <View style={styles.reviewHead}>
            <Slab style={{ flex: 1 }}>{t('reviewsHeading')}</Slab>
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
              <Card key={r.id} style={styles.review}>
                <View style={styles.reviewTop}>
                  <Txt font="bodyBold" size={12.5} style={{ flex: 1 }}>
                    {r.author_name || t('reviewAnonymous')}
                  </Txt>
                  <Rating value={r.rating} />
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
                  <Txt size={12.5} lineHeight={19} color={colors.textBody} style={{ marginTop: 4 }}>
                    {r.comment}
                  </Txt>
                ) : null}
              </Card>
          ))}
          {isApiEnabled() ? (
            <Touch
              accessibilityRole="button"
              onPress={() => setReportTarget({ type: 'listing', id: item.id })}
              style={{ marginTop: 14, alignSelf: 'flex-start' }}
            >
              <Txt size={12} color={colors.textFaint} style={{ textDecorationLine: 'underline' }}>
                {t('reportListingLink')}
              </Txt>
            </Touch>
          ) : null}
        </View>
      </ScrollView>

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
        onNeedsPass={() => router.push('/pass')}
        onNeedsAccount={() => router.push('/(onboarding)/login')}
      />

      {/* A bookable listing gets a bar; the rest are already served by the actions above, and a
          second button that only scrolls somewhere is noise. */}
      {behaviour.kind === 'book' ? (
        <View style={[styles.footer, { paddingBottom: navClear + 12 }]}>
          <PrimaryButton
            label={t(behaviour.ctaKey)}
            onPress={() => router.push(`/book/${item.id}` as never)}
            haptic="medium"
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  body: { paddingHorizontal: 20, paddingBottom: 34, width: '100%', maxWidth: readingMax, alignSelf: 'center' },
  head: { marginTop: 16 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 12 },
  priceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  whenCard: { marginTop: 12, paddingHorizontal: 15, paddingVertical: 13 },
  calendarBtn: {
    marginTop: 9,
    minHeight: 48,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reviewHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  review: { paddingHorizontal: 14, paddingVertical: 12, marginBottom: 8 },
  reviewTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heart: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
