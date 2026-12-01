import { useLocalSearchParams, useRouter } from 'expo-router';
import { ShareNetwork, SlidersHorizontal, WhatsappLogo } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Share, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import { hostPage, type HostPageDTO } from '@/api/endpoints';
import { Body, HostMiniSite, ListingHostLinks, Screen, ScreenHeader, Stars, Touch, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { waLink, waShare } from '@/lib/tripMessages';
import { colors, radius, touch } from '@/theme';

/**
 * A host's public page: aanganerp.in/<type>/<business-name>, the same as the website's
 * frontend/src/pages/HostPage.tsx. The mini-site with live Call / WhatsApp / Direction (locked
 * without the pass), home delivery where offered, the host's listings and their reviews.
 */
export default function HostPageScreen() {
  const { type, slug } = useLocalSearchParams<{ type: string; slug: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const [data, setData] = useState<HostPageDTO | null>(null);
  const [missing, setMissing] = useState(false);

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

  if (missing) {
    return (
      <Screen>
        <ScreenHeader />
        <View style={styles.centre}>
          <Txt font="displayBold" size={16} center>This page is not available</Txt>
          <Txt size={12.5} color={colors.textMuted} center style={{ marginTop: 6 }}>The host may not be live on aangan yet.</Txt>
        </View>
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <ScreenHeader />
        <View style={styles.centre}><ActivityIndicator color={colors.pine} /></View>
      </Screen>
    );
  }

  const { page, contact } = data;
  const url = `${WEB_BASE}${page.path}`;
  const direction =
    typeof page.latitude === 'number' && typeof page.longitude === 'number'
      ? `https://www.google.com/maps/dir/?api=1&destination=${page.latitude},${page.longitude}`
      : page.location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(page.location)}` : null;
  // Home delivery opens the listing the host picked for Ask to book (Customise your page), else the first.
  const first = data.listings.find((l) => l.id === page.site?.featured) ?? data.listings[0];

  return (
    <Screen>
      <ScreenHeader title={page.name} />
      <Body bottomPad={30} contentContainerStyle={{ gap: 14, paddingTop: 10 }}>
        {data.not_live ? (
          <View style={styles.notice} testID="host-page-not-live">
            <Txt font="bodyBold" size={12.5} color={colors.orangeInk}>Only you can see this page until your plan is live and approved.</Txt>
          </View>
        ) : null}

        <HostMiniSite
          data={{ ...page, joinedAt: page.joinedAt ?? null, rating: page.rating ?? null }}
          ownerView={data.own === true}
          services={data.listings.length ? (
          <View style={{ gap: 10 }} testID="host-page-listings">
            <Txt font="bodyBold" size={11} color={colors.inkSoft} letterSpacing={1.4}>{`Book with ${page.name}`.toUpperCase()}</Txt>
            {data.listings.map((l) => (
              <Touch key={l.id} accessibilityRole="link" onPress={() => router.push((l.type === 'homestay' ? `/stay/${l.id}` : `/listing/${l.id}`) as never)} style={styles.listing}>
                {l.image ? <Image source={{ uri: fixMediaUrl(l.image) }} style={styles.thumb} /> : <View style={[styles.thumb, { backgroundColor: colors.mist }]} />}
                <View style={{ flex: 1 }}>
                  <Txt font="bodyBold" size={14} numberOfLines={1}>{l.title}</Txt>
                  <Txt size={12} color={colors.textMuted} numberOfLines={1}>{l.location}</Txt>
                  {l.price ? <Txt font="bodyBold" size={12.5} color={colors.green}>from ₹{l.price.toLocaleString('en-IN')}</Txt> : null}
                </View>
              </Touch>
            ))}
          </View>
        ) : null}
          reviews={data.reviews.length ? (
          <View style={{ gap: 10 }} testID="host-page-reviews">
            <Txt font="bodyBold" size={11} color={colors.inkSoft} letterSpacing={1.4}>WHAT GUESTS SAY</Txt>
            {data.reviews.map((r) => (
              <View key={r.id} style={styles.review}>
                <View style={styles.row}>
                  <Stars value={r.rating} size={12} />
                  <Txt font="bodyBold" size={12.5}>{r.author}</Txt>
                </View>
                {r.comment ? <Txt size={13} color={colors.textBody} style={{ marginTop: 4 }}>{r.comment}</Txt> : null}
              </View>
            ))}
          </View>
        ) : null}
          actions={{
            call: contact.phone ? `tel:${contact.phone}` : null,
            whatsapp: contact.whatsapp || contact.phone ? waLink(contact.whatsapp || contact.phone, `Namaste! I found ${page.name} on aangan.`) : null,
            direction,
            locked: contact.locked,
          }}
        />

        {page.homeDelivery && first ? (
          <ListingHostLinks listingId={first.id} place={page.name} type={first.type} extras={first.extras} />
        ) : null}

        <View style={styles.row}>
          <Touch accessibilityRole="button" onPress={() => void Share.share({ title: page.name, message: url })} style={styles.pill}>
            <ShareNetwork size={14} color={colors.green} weight="bold" />
            <Txt font="bodyBold" size={12} color={colors.green}>Share</Txt>
          </Touch>
          <Touch accessibilityRole="link" onPress={() => void Linking.openURL(waShare(`${page.name} on aangan: ${url}`))} style={[styles.pill, styles.wa]}>
            <WhatsappLogo size={14} color="#FFFFFF" weight="fill" />
            <Txt font="bodyBold" size={12} color="#FFFFFF">Share on WhatsApp</Txt>
          </Touch>
          {data.own ? (
            <Touch accessibilityRole="link" onPress={() => router.push('/provider/website' as never)} style={styles.pill} testID="host-page-customise">
              <SlidersHorizontal size={14} color={colors.green} weight="bold" />
              <Txt font="bodyBold" size={12} color={colors.green}>{t('siteCustomise')}</Txt>
            </Touch>
          ) : null}
        </View>

      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  notice: { backgroundColor: colors.orangeSoft, borderRadius: radius.cardXs, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, minHeight: touch },
  wa: { backgroundColor: '#25D366', borderColor: '#25D366' },
  listing: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.cardXs, padding: 10 },
  thumb: { width: 64, height: 64, borderRadius: 12 },
  review: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.cardXs, padding: 12 },
});
