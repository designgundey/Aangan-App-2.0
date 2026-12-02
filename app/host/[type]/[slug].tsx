import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowUpRight, Heart, PencilSimple, ShareNetwork, SlidersHorizontal, WhatsappLogo } from 'phosphor-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Share, StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { ApiError } from '@/api/client';
import { hostPage, type HostPageDTO } from '@/api/endpoints';
import { Body, HostMiniSite, ListingHostLinks, Screen, ScreenHeader, Stars, Touch, Txt } from '@/components';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import { businessAccent, readableOn } from '@/lib/businessTheme';
import { WEB_BASE } from '@/lib/legal';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { waLink, waShare } from '@/lib/tripMessages';
import { useStore } from '@/state/store';
import { useOptimisticSaved } from '@/state/useOptimisticSaved';
import { radius, touch } from '@/theme';

/**
 * A host's public page: aanganerp.in/<type>/<business-name>, the same as the website's
 * frontend/src/pages/HostPage.tsx. The mini-site with live Call / WhatsApp / Direction (locked
 * without the pass), home delivery where offered, the host's listings and their reviews, laid out
 * as the host set it on Customise your page (app/provider/website.tsx).
 *
 * The host looking at their own page has two views, as on the website: "Your view" for editing
 * (Edit page, Customise page, each listing opens its editor, no booking) and "Guest view", exactly
 * what travellers get (Request to book and Save on the listing the host picked, Direction).
 */
export default function HostPageScreen() {
  const { type, slug } = useLocalSearchParams<{ type: string; slug: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c, dark } = useAg();
  const [data, setData] = useState<HostPageDTO | null>(null);
  const [missing, setMissing] = useState(false);
  const [viewAs, setViewAs] = useState<'owner' | 'traveller'>('owner');
  const { state, toggleSaved } = useStore();
  // Request to book and Save go to the listing the host picked (Customise your page), else the first.
  const first = data ? data.listings.find((l) => l.id === data.page.site?.featured) ?? data.listings[0] : undefined;
  const saved = !!first && state.savedIds.includes(first.id);
  const [liked, setLiked] = useOptimisticSaved(saved);
  const onSave = async () => {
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

  useEffect(() => {
    const controller = new AbortController();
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

  if (missing) {
    return (
      <Screen>
        <ScreenHeader />
        <View style={styles.centre}>
          <Txt font="displayBold" size={16} center>{t('hostMissingTitle')}</Txt>
          <Txt size={12.5} color={c.inkMuted} center style={{ marginTop: 6 }}>{t('hostMissingBody')}</Txt>
          <Touch accessibilityRole="link" onPress={() => router.replace('/explore' as never)} style={[styles.pill, { marginTop: 14 }]} testID="host-page-explore">
            <Txt font="bodyBold" size={12} color={c.r}>{t('hostExplore')}</Txt>
          </Touch>
        </View>
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <ScreenHeader />
        <View style={styles.centre}><ActivityIndicator color={c.r} /></View>
      </Screen>
    );
  }

  const { page, contact } = data;
  const own = data.own === true;
  const ownerView = own && viewAs === 'owner';
  const url = `${WEB_BASE}${page.path}`;
  // The business's own colour (Customise your page), else aangan's.
  const accent = businessAccent(page.theme) ?? c.r;
  const primary = { backgroundColor: accent, borderColor: accent };
  // The business colour is darkened to carry white text; as text on a dark surface it is lifted to read.
  const accentText = dark ? readableOn(accent, c.surface) : accent;
  // Direction only for a homestay (people travel to it; a driver or guide comes to them), and only
  // for travellers: the host does not need directions to their own place.
  const direction = page.type !== 'homestay' || ownerView
    ? null
    : typeof page.latitude === 'number' && typeof page.longitude === 'number'
      ? `https://www.google.com/maps/dir/?api=1&destination=${page.latitude},${page.longitude}`
      : page.location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${page.name} ${page.location}`)}` : null;
  const listingPath = (l: { id: string; type: string }) =>
    ownerView ? `/provider/listing-editor?id=${l.id}` : l.type === 'homestay' ? `/stay/${l.id}` : `/listing/${l.id}`;

  return (
    <Screen>
      <ScreenHeader title={page.name} />
      <Body bottomPad={30} contentContainerStyle={{ gap: 14, paddingTop: 10 }}>
        {data.not_live ? (
          <View style={styles.notice} testID="host-page-not-live">
            <Txt font="bodyBold" size={12.5} color={c.fail}>{t('hostNotLive')}</Txt>
          </View>
        ) : null}

        <HostMiniSite
          data={{ ...page, joinedAt: page.joinedAt ?? null, rating: page.rating ?? null }}
          ownerView={ownerView}
          copyUrl={url}
          underAddress={own ? (
            <View style={{ gap: 6 }} testID="own-page-preview">
              <View style={styles.seg} accessibilityRole="radiogroup" accessibilityLabel={t('hostViewAs')}>
                {(['owner', 'traveller'] as const).map((v) => {
                  const on = viewAs === v;
                  return (
                    <Touch key={v} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setViewAs(v)}
                      style={[styles.segBtn, on && { backgroundColor: accent }]} testID={`page-view-as-${v}`}>
                      <Txt font="bodyBold" size={12.5} color={on ? c.onR : c.inkStrong}>{t(v === 'owner' ? 'hostViewOwner' : 'hostViewGuest')}</Txt>
                    </Touch>
                  );
                })}
              </View>
              <Txt size={12} lineHeight={17} color={c.ink7}>{t(ownerView ? 'hostViewOwnerNote' : 'hostViewGuestNote')}</Txt>
            </View>
          ) : null}
          extraActions={ownerView ? (
            <View style={styles.row} testID="host-page-actions">
              <Touch accessibilityRole="link" onPress={() => router.push('/provider/profile' as never)} style={[styles.pill, primary]} testID="host-page-edit">
                <PencilSimple size={14} color={c.onR} weight="bold" />
                <Txt font="bodyBold" size={12} color={c.onR}>{t('hostEditPage')}</Txt>
              </Touch>
              <Touch accessibilityRole="link" onPress={() => router.push('/provider/website' as never)} style={styles.pill} testID="host-page-customise">
                <SlidersHorizontal size={14} color={c.r} weight="bold" />
                <Txt font="bodyBold" size={12} color={c.r}>{t('siteCustomise')}</Txt>
              </Touch>
            </View>
          ) : first ? (
            <View style={styles.row} testID="host-page-actions">
              <Touch accessibilityRole="link" onPress={() => router.push(listingPath(first) as never)}
                style={[styles.pill, primary, { flex: 1, justifyContent: 'center' }]} testID="host-page-book">
                <Txt font="bodyBold" size={13} color={c.onR}>{t('requestToBook')}</Txt>
              </Touch>
              <Touch accessibilityRole="button" accessibilityLabel={t(liked ? 'hostSaved' : 'save')} accessibilityState={{ selected: liked }}
                onPress={() => void onSave()} style={styles.heart} testID="host-page-save">
                <Heart size={18} weight={liked ? 'fill' : 'regular'} color={liked ? c.fail : c.inkStrong} />
              </Touch>
            </View>
          ) : null}
          services={data.listings.length ? (
            <View style={{ gap: 10 }} testID="host-page-listings">
              <Txt font="bodyBold" size={11} color={c.ink7} letterSpacing={1.4}>{t('hostBookWith', { name: page.name }).toUpperCase()}</Txt>
              {data.listings.map((l) => (
                <Touch key={l.id} accessibilityRole="link" onPress={() => router.push(listingPath(l) as never)} style={styles.listing} testID={`host-page-listing-${l.id}`}>
                  {l.image ? <Image source={{ uri: fixMediaUrl(l.image) }} style={styles.thumb} /> : <View style={[styles.thumb, { backgroundColor: c.soft }]} />}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt font="bodyBold" size={14} numberOfLines={1}>{l.title}</Txt>
                    <Txt size={12} color={c.inkMuted} numberOfLines={1}>
                      {[l.location, l.review_count ? `★ ${Number(l.rating).toFixed(1)} (${l.review_count})` : ''].filter(Boolean).join(' · ')}
                    </Txt>
                    {l.description ? <Txt size={12} lineHeight={17} color={c.ink7} numberOfLines={2}>{l.description}</Txt> : null}
                    <View style={[styles.row, { gap: 6 }]}>
                      {l.price ? (
                        <Txt font="bodyBold" size={12.5} color={accentText}>
                          {t('hostFrom', { price: l.price.toLocaleString('en-IN') })}{UNIT[l.type] ? ` ${t(UNIT[l.type]!)}` : ''}
                        </Txt>
                      ) : null}
                      {l.available === false ? (
                        <Txt font="bodyBold" size={11.5} color={c.fail}>{t('hostNotTaking')}</Txt>
                      ) : ownerView && l.live === false ? (
                        <Txt font="bodyBold" size={11.5} color={c.fail}>{t('hostLapsed')}</Txt>
                      ) : null}
                    </View>
                  </View>
                  <View style={[styles.row, { gap: 2 }]}>
                    <Txt font="bodyBold" size={12} color={accentText}>{t(ownerView ? 'hostEdit' : 'hostViewAndBook')}</Txt>
                    {ownerView ? <PencilSimple size={14} color={accentText} /> : <ArrowUpRight size={14} color={accentText} />}
                  </View>
                </Touch>
              ))}
            </View>
          ) : null}
          reviews={(
            // Reviews always show, as on the website: travellers can see there are none yet.
            <View style={{ gap: 10 }} testID="host-page-reviews">
              <Txt font="bodyBold" size={11} color={c.ink7} letterSpacing={1.4}>{t('hostReviews').toUpperCase()}</Txt>
              {data.reviews.length === 0 ? (
                <Txt size={13} color={c.inkMuted}>{t('hostNoReviews')}</Txt>
              ) : data.reviews.map((r) => (
                <View key={r.id} style={styles.review}>
                  <View style={styles.row}>
                    <Stars value={r.rating} size={12} />
                    <Txt font="bodyBold" size={12.5}>{r.author}</Txt>
                    <Txt size={11.5} color={c.inkMuted}>
                      {new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </Txt>
                  </View>
                  {r.comment ? <Txt size={13} color={c.ink7} style={{ marginTop: 4 }}>{r.comment}</Txt> : null}
                </View>
              ))}
            </View>
          )}
          actions={{
            call: contact.phone ? `tel:${contact.phone}` : null,
            whatsapp: contact.whatsapp || contact.phone ? waLink(contact.whatsapp || contact.phone, `Namaste! I found ${page.name} on aangan.`) : null,
            direction,
            locked: contact.locked,
          }}
        />

        {page.homeDelivery && first && !ownerView ? (
          <ListingHostLinks listingId={first.id} place={page.name} type={first.type} extras={{ ...first.extras, home_delivery: true }} />
        ) : null}

        <View style={styles.row}>
          <Touch accessibilityRole="button" onPress={() => void Share.share({ title: page.name, message: url })} style={styles.pill}>
            <ShareNetwork size={14} color={c.r} weight="bold" />
            <Txt font="bodyBold" size={12} color={c.r}>{t('hostShare')}</Txt>
          </Touch>
          <Touch accessibilityRole="link" onPress={() => void Linking.openURL(waShare(`${page.name} on aangan: ${url}`))} style={[styles.pill, styles.wa]}>
            {/* White on WhatsApp's own brand green. */}
            <WhatsappLogo size={14} color="#FFFFFF" weight="fill" />
            <Txt font="bodyBold" size={12} color="#FFFFFF">{t('hostShareWhatsapp')}</Txt>
          </Touch>
        </View>
      </Body>
    </Screen>
  );
}

/** A listing's price unit, as the website's ServiceCard. */
const UNIT: Record<string, StringKey | undefined> = { homestay: 'hostPerNight', driver: 'hostPerDay', guide: 'hostPerDay' };

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  notice: { backgroundColor: c.failBg, borderRadius: radius.cardXs, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: c.hairline, minHeight: touch },
  wa: { backgroundColor: '#25D366', borderColor: '#25D366' }, // WhatsApp's brand green
  heart: { width: touch, height: touch, borderRadius: radius.pill, borderWidth: 1, borderColor: c.hairline, alignItems: 'center', justifyContent: 'center' },
  seg: { flexDirection: 'row', alignSelf: 'flex-start', padding: 3, gap: 3, borderRadius: radius.pill, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
  segBtn: { paddingHorizontal: 14, minHeight: touch, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  listing: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.surface, borderWidth: 1, borderColor: c.hairline, borderRadius: radius.cardXs, padding: 10 },
  thumb: { width: 64, height: 64, borderRadius: 12 },
  review: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.hairline, borderRadius: radius.cardXs, padding: 12 },
});
