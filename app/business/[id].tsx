import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AgText, PageHead, Press, SecHead, useAg, useAgStyles, type Ag } from '@/ag';
import { publicBusiness, type PublicBusinessDTO } from '@/api/endpoints';
import { Body, Screen, ScreenHeader } from '@/components';
import { useI18n, type StringKey } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';

const CATEGORY: Record<string, StringKey> = {
  spot: 'pgCat_spot',
  homestay: 'pgCat_homestay',
  driver: 'pgCat_driver',
  shop: 'pgCat_shop',
  cafe: 'pgCat_cafe',
  event: 'pgCat_event',
  biodiversity: 'pgCat_biodiversity',
  guide: 'pgCat_guide',
  food: 'pgCat_food',
};

/** Where a listing opens in the app (ag/cards listingHref: homestays have their own screen). */
const listingPath = (l: { id: string; type: string }) => (l.type === 'homestay' ? `/stay/${l.id}` : `/listing/${l.id}`);

/**
 * The old /business/<id> address: the website's pages/PublicBusiness.tsx. Forwards to the host's
 * page when the business has one (business.page_path → app/host/[type]/[slug]); otherwise shows
 * the business (photo, type, name, description) and its listings two by two.
 */
export default function PublicBusinessScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { c } = useAg();
  const styles = useAgStyles(makeStyles);
  // null: loading; false: not found.
  const [data, setData] = useState<PublicBusinessDTO | false | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    publicBusiness(String(id), controller.signal)
      .then(setData)
      .catch(() => { if (!controller.signal.aborted) setData(false); });
    return () => controller.abort();
  }, [id]);

  if (data && data.business.page_path) return <Redirect href={`/host${data.business.page_path}` as never} />;

  const business = data ? data.business : null;
  const cover = business?.images?.[0] ? fixMediaUrl(business.images[0]) : undefined;

  return (
    <Screen>
      <ScreenHeader />
      <Body contentContainerStyle={{ gap: 16, paddingTop: 8 }} testID="public-business">
        {data === null ? (
          <AgText variant="small" testID="public-business-loading">{t('pgBizLoading')}</AgText>
        ) : !business || !data ? (
          <PageHead title={t('pgBizNotFound')} />
        ) : (
          <>
            {cover ? <Image source={{ uri: cover }} style={styles.cover} accessibilityIgnoresInvertColors /> : null}
            <PageHead
              eyebrow={CATEGORY[business.type] ? t(CATEGORY[business.type]) : business.type}
              title={business.name}
              sub={business.description ?? undefined}
            />
            {data.listings.length > 0 ? (
              <View>
                <SecHead title={t('pgBookWith', { name: business.name })} style={{ marginTop: 0 }} />
                <View style={styles.grid}>
                  {data.listings.map((l, i) => {
                    const even = i % 2 === 1;
                    const img = l.image ? fixMediaUrl(l.image) : undefined;
                    return (
                      <Press key={l.id} accessibilityRole="link" accessibilityLabel={l.title} onPress={() => router.push(listingPath(l) as never)}
                        style={[styles.card, { borderColor: even ? c.blush2 : c.warmline }]} testID={`public-business-listing-${l.id}`}>
                        <LinearGradient colors={even ? [c.blushHi, c.blush] : [c.cremeHi, c.creme]} style={StyleSheet.absoluteFill} />
                        {img ? <Image source={{ uri: img }} style={styles.img} /> : <View style={styles.img} />}
                        <View style={styles.body}>
                          <AgText variant="lead" numberOfLines={2}>{l.title}</AgText>
                          <AgText variant="meta">
                            {l.location}{l.price ? ` · ${t('pgBizFromPrice', { price: l.price })}` : ''}
                          </AgText>
                        </View>
                      </Press>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </>
        )}
      </Body>
    </Screen>
  );
}

const makeStyles = ({ c, shape, shadow }: Ag) =>
  StyleSheet.create({
    cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: shape.card, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.creme2 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
    card: { width: '48.5%', overflow: 'hidden', borderRadius: shape.card, borderWidth: 1, boxShadow: shadow.warm },
    img: { width: '100%', aspectRatio: 4 / 3, backgroundColor: c.creme2, borderBottomWidth: 1, borderBottomColor: c.warmline },
    body: { gap: 4, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14 },
  });
