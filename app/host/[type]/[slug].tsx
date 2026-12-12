import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Heart } from 'phosphor-react-native/src/icons/Heart';
import { Star } from 'phosphor-react-native/src/icons/Star';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';

import { AgScope, AgText, Box, Button, FONT, PageHead, Press, Seg, useAg, useAgStyles, type Ag } from '@/ag';
import { ApiError } from '@/api/client';
import { hostPage, type HostPageDTO } from '@/api/endpoints';
import { Body, HostMiniSite, ListingHostLinks, Screen, ScreenHeader } from '@/components';
import { directionUrl, featuredListing, reviewDate, servicePath, servicesKey } from '@/components/hostpage/logic';
import { ServiceCard } from '@/components/hostpage/ServiceCard';
import { useI18n } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { useStore } from '@/state/store';
import { useOptimisticSaved } from '@/state/useOptimisticSaved';

/**
 * A host's public page, aanganerp.in/<type>/<business-name>, exactly as the website's
 * frontend/src/pages/HostPage.tsx: the mini-site in the business's own colour, with the address to
 * copy and share, the actions under the name (Ask to book, home delivery, Direction for a homestay,
 * Save), "Book with …" services, the story, photos and reviews, laid out as the host set it on
 * Customise your page (app/provider/website.tsx).
 *
 * The host looking at their own page has two views, as on the website: "Your view" for editing
 * (Edit page, Customise page, each listing opens its editor, no booking) and "Guest view", exactly
 * what travellers get. Phone numbers are never shown here: they open on a confirmed booking.
 */
export default function HostPageScreen() {
  const { type, slug } = useLocalSearchParams<{ type: string; slug: string }>();
  const router = useRouter();
  const [data, setData] = useState<HostPageDTO | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setMissing(false);
    hostPage(String(type), String(slug), controller.signal)
      .then(setData)
      .catch((err) => {
        // A page asked for under the wrong type answers 404 with where it really lives.
        const path = err instanceof ApiError ? (err.body as { path?: string } | undefined)?.path : undefined;
        if (path) router.replace(`/host${path}` as never);
        else if (!controller.signal.aborted) setMissing(true);
      });
    return () => controller.abort();
  }, [type, slug, router]);

  // Back from Customise page, Edit page or a listing's editor: read the page again, so the host
  // sees what they just saved. The first focus is the load above.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focused.current) {
        focused.current = true;
        return;
      }
      const controller = new AbortController();
      hostPage(String(type), String(slug), controller.signal).then(setData).catch(() => {});
      return () => controller.abort();
    }, [type, slug])
  );

  if (missing) return <Missing />;
  if (!data) return <Loading />;
  // The whole page in the business's own colour (profile.theme), when the host picked one.
  return (
    <AgScope themeKey={data.page.theme}>
      <HostPageView data={data} />
    </AgScope>
  );
}

function Loading() {
  const { t } = useI18n();
  return (
    <Screen>
      <ScreenHeader />
      <View style={{ paddingHorizontal: 16, paddingTop: 4 }}>
        <AgText variant="small" testID="host-page-loading">{t('hpLoading')}</AgText>
      </View>
    </Screen>
  );
}

function Missing() {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <Screen>
      <ScreenHeader />
      <View style={{ paddingHorizontal: 16, paddingTop: 4, gap: 16 }} testID="host-page-missing">
        <PageHead title={t('hostMissingTitle')} sub={t('hpMissingBody')} />
        <Button label={t('hostExplore')} go onPress={() => router.replace('/explore' as never)} testID="host-page-explore" />
      </View>
    </Screen>
  );
}

function HostPageView({ data }: { data: HostPageDTO }) {
  const router = useRouter();
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { state, toggleSaved } = useStore();
  const [viewAs, setViewAs] = useState<'owner' | 'traveller'>('owner');
  const { page, listings, reviews } = data;
  const own = data.own === true;
  const ownerView = own && viewAs === 'owner';
  const url = `${WEB_BASE}${page.path}`;
  const direction = directionUrl(page, ownerView);
  // Ask to book and Save go to the listing the host picked (Customise your page), else the first.
  const first = featuredListing(listings, page.site?.featured);
  const saved = !!first && state.savedIds.includes(first.id);
  const [liked, setLiked] = useOptimisticSaved(saved);
  const save = async () => {
    if (!first) return;
    setLiked(!liked);
    try {
      await toggleSaved(first.id);
    } catch (err) {
      setLiked(saved);
      if (err instanceof ApiError && err.isSupportRequired) router.push('/pass');
      else if (err instanceof ApiError && err.isAuth) router.push('/(onboarding)/login');
    }
  };
  const go = (path: string) => router.push(path as never);

  return (
    <Screen>
      <ScreenHeader />
      <Body padded={false} bottomPad={96} contentContainerStyle={styles.main} testID="host-page">
        {data.not_live ? (
          <Box tone="blush" flat testID="host-page-not-live">
            <AgText variant="small" color={c.inkStrong} style={{ letterSpacing: 0 }}>{t('hpNotLive')}</AgText>
          </Box>
        ) : null}

        <HostMiniSite
          data={{ ...page, joinedAt: page.joinedAt ?? null, rating: page.rating ?? null }}
          copyUrl={url}
          ownerView={ownerView}
          underAddress={own ? (
            <View style={{ gap: 6 }} testID="own-page-preview">
              <Seg<'owner' | 'traveller'> value={viewAs} onChange={setViewAs} label={t('hostViewAs')} style={{ alignSelf: 'flex-start', minWidth: 264, maxWidth: '100%' }}
                options={[
                  { value: 'owner', label: t('hostViewOwner'), testID: 'page-view-as-owner' },
                  { value: 'traveller', label: t('hostViewGuest'), testID: 'page-view-as-traveller' },
                ]} />
              <AgText variant="small">{t(ownerView ? 'hpViewOwnerNote' : 'hostViewGuestNote')}</AgText>
            </View>
          ) : null}
          services={listings.length > 0 ? (
            <View style={{ gap: 12 }} testID="host-page-services">
              <View>
                <AgText variant="eyebrow">{t(servicesKey(listings.length), { count: listings.length })}</AgText>
                <AgText variant="section" accessibilityRole="header" style={styles.svcTitle}>{t('hostBookWith', { name: page.name })}</AgText>
              </View>
              {listings.map((l) => (
                <ServiceCard key={l.id} l={l} ownerView={ownerView} onPress={() => go(servicePath(l, ownerView))} />
              ))}
            </View>
          ) : null}
          reviews={(
            <Box testID="host-page-reviews">
              <AgText variant="section" accessibilityRole="header">{t('hpReviews')}</AgText>
              {reviews.length === 0 ? (
                <AgText variant="body" color={c.inkMuted} style={{ fontSize: 16, lineHeight: 24 }}>{t('hostNoReviews')}</AgText>
              ) : reviews.map((r) => (
                <View key={r.id} style={{ gap: 2 }}>
                  <View style={styles.starline} accessible accessibilityLabel={t('agOutOf5', { value: r.rating })}>
                    <Star size={18} weight="fill" color={c.star} />
                    <AgText variant="lead" color={c.star} style={{ fontFamily: FONT[600], lineHeight: 24 }}>{r.rating}</AgText>
                  </View>
                  {r.comment ? <AgText variant="body" style={{ fontSize: 16, lineHeight: 24 }}>{r.comment}</AgText> : null}
                  <AgText variant="small">{r.author}, {reviewDate(r.created_at)}</AgText>
                </View>
              ))}
            </Box>
          )}
          actions={(
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.acts} testID="host-page-actions">
              {ownerView ? (
                <>
                  <Button variant="primary" size="sm" go label={t('hostEditPage')} onPress={() => go('/provider/profile')} testID="host-page-edit" />
                  <Button variant="tonal" size="sm" icon="filter" label={t('siteCustomise')} onPress={() => go('/provider/website')} testID="host-page-customise" />
                </>
              ) : (
                <>
                  {first ? (
                    <Button variant="primary" size="sm" go label={t('hpAskToBook')} onPress={() => go(servicePath(first, false))} testID="host-page-book" />
                  ) : null}
                  {page.homeDelivery && first ? (
                    <ListingHostLinks listingId={first.id} place={page.name} type={first.type} extras={{ ...first.extras, home_delivery: true }} />
                  ) : null}
                  {direction ? (
                    <Button variant="tonal" size="sm" icon="pin" label={t('miniDirection')} onPress={() => void Linking.openURL(direction).catch(() => {})} testID="mini-site-direction" />
                  ) : null}
                  {first ? (
                    <Press accessibilityRole="button" accessibilityLabel={t(liked ? 'hostSaved' : 'save')} accessibilityState={{ selected: liked }}
                      onPress={() => void save()} style={styles.rowic} testID="host-page-save">
                      <Heart size={18} color={c.r} weight={liked ? 'fill' : 'regular'} />
                    </Press>
                  ) : null}
                </>
              )}
              {/* Share and Copy sit on the address pill above. */}
            </ScrollView>
          )}
        />
      </Body>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  main: { paddingHorizontal: 16, paddingTop: 4, gap: 16 },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 4 },
  rowic: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.outline, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  svcTitle: { marginTop: 2, fontSize: 22, lineHeight: 28, letterSpacing: -0.22 },
  starline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
