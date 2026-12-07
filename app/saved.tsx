import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Box, Button, Chip, Chips, Grid, Icon, PageHead, SaveHeart, SpotCard, StayCard, TextField, useAg, useAgStyles, type Ag } from '@/ag';
import { ApiError, isApiEnabled } from '@/api/client';
import { getListing, listFavorites } from '@/api/endpoints';
import { fetchMyPlans, type TripPlan } from '@/api/plans';
import type { ListingDTO } from '@/api/types';
import { Body, Screen, ScreenHeader } from '@/components';
import { GridTile } from '@/components/category';
import { PlanCard } from '@/components/plans/PlanCard';
import { useI18n, type StringKey } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { distanceTo, kmLabel, placeFor } from '@/lib/nearPlaces';
import { useStore } from '@/state/store';
import { gutter, useLayout } from '@/theme';

/** The order of the saved groups: places to see, stays, rides, guides, food, shops, events. */
const TYPE_ORDER = ['spot', 'biodiversity', 'homestay', 'driver', 'guide', 'cafe', 'shop', 'event'];
const STAY_TYPES = new Set(['homestay', 'driver', 'guide', 'cafe', 'shop']);
const SPOT_TYPES = new Set(['spot', 'biodiversity']);
const BOOKABLE = new Set(['homestay', 'driver', 'guide']);
const TYPE_LABEL: Record<string, StringKey> = {
  spot: 'svTSpots', biodiversity: 'agNatureTitle', homestay: 'agTileStays', driver: 'agTileCars', guide: 'agTileGuides',
  cafe: 'agCafesTitle', shop: 'agTileShops', event: 'agFestivals',
};
/** Stay cards measure from town, as the category lists do. */
const TOWN = placeFor('darjeeling');

/**
 * Saved, as the website's (frontend/src/pages/Saved.tsx): the places you kept, grouped by kind two
 * to a row, with pills to show one kind, Plan a trip, a shareable trip-plan link, and the trip plans
 * you saved with their heart. /saved?plan=id,id shows a shared plan to anyone.
 */
export default function SavedScreen() {
  const styles = useAgStyles(makeStyles);
  const router = useRouter();
  const { t } = useI18n();
  const { c } = useAg();
  const { state } = useStore();
  const { width } = useLayout();
  const tileW = Math.floor((width - gutter * 2 - 12) / 2);
  const shared = (useLocalSearchParams<{ plan?: string }>().plan || '').trim();

  const [items, setItems] = useState<ListingDTO[]>([]);
  const [loading, setLoading] = useState(isApiEnabled() && (state.signedIn || !!shared));
  const [error, setError] = useState<string | null>(null);
  const [plans, setPlans] = useState<TripPlan[]>([]);
  const [kind, setKind] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tripTitle, setTripTitle] = useState(() => t('svDefaultTripName'));

  const load = useCallback(async () => {
    if (!isApiEnabled()) { setLoading(false); return; }
    if (shared) {
      const ids = shared.split(',').filter(Boolean);
      const got = await Promise.all(ids.map((id) => getListing(id).catch(() => null)));
      setItems(got.filter(Boolean) as ListingDTO[]);
      setLoading(false);
      return;
    }
    if (!state.signedIn) { setLoading(false); return; }
    setError(null);
    fetchMyPlans().then((m) => setPlans(m.saved)).catch(() => setPlans([]));
    try {
      setItems(await listFavorites());
    } catch (err) {
      // A 402 means the pass has lapsed: the server gates saving behind it, so say that.
      setError(err instanceof ApiError && err.isSupportRequired ? t('savedNeedsPass') : (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [shared, state.signedIn, t]);

  useEffect(() => { void load(); }, [load]);

  // A card whose heart is turned off here leaves the list at once.
  const list = shared ? items : items.filter((i) => state.savedIds.includes(i.id));
  const head = <PageHead eyebrow={shared ? t('svSharedLabel') : t('agYourFavourites')} title={shared ? t('svSharedTitle') : t('agTabSaved')} />;

  if (!state.signedIn && !shared) {
    return (
      <Screen>
        <ScreenHeader />
        <Body contentContainerStyle={styles.page}>
          {head}
          <Box style={styles.empty} testID="saved-guest">
            <Icon name="heart" size={24} color={c.ink7} />
            <AgText variant="body" color={c.ink7} style={styles.center}>{t('svNone')}</AgText>
            <AgText variant="small" style={styles.center}>{t('svEmptyHint')}</AgText>
            <Button go label={t('mtFind')} onPress={() => router.push('/' as never)} testID="saved-find-place" />
            <Button variant="text" size="sm" label={t('agLogin')} onPress={() => router.push('/(onboarding)/login?next=/saved' as never)} testID="saved-login" />
          </Box>
        </Body>
      </Screen>
    );
  }

  const kinds = TYPE_ORDER.filter((k) => list.some((i) => i.type === k))
    .concat([...new Set(list.map((i) => String(i.type)))].filter((k) => !TYPE_ORDER.includes(k)));
  const pick = kinds.includes(kind) ? kind : '';
  const groups = kinds.filter((k) => !pick || k === pick);
  const label = (k: string) => (TYPE_LABEL[k] ? t(TYPE_LABEL[k]) : k);

  const shareUrl = `${WEB_BASE}/saved?plan=${encodeURIComponent(list.map((i) => i.id).join(','))}`;
  const homestays = list.filter((i) => i.type === 'homestay');
  const drivers = list.filter((i) => i.type === 'driver');
  const others = list.filter((i) => i.type !== 'homestay' && i.type !== 'driver');
  const copy = () => {
    void Clipboard.setStringAsync(shareUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  const whatsapp = () => {
    const text = `${t('svWaMessage')}\n\n${shareUrl}`;
    void Linking.openURL(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`).catch(() => {});
  };

  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={28} contentContainerStyle={styles.page}>
        {head}
        {loading ? <ActivityIndicator color={c.r} style={{ marginTop: 24 }} /> : null}

        {!loading && error ? (
          <Box style={styles.empty}><AgText variant="body" color={c.fail} style={styles.center}>{error}</AgText></Box>
        ) : null}

        {!loading && list.length > 0 ? (
          <Chips scroll>
            <Chip on={!pick} label={t('mtAll')} count={list.length} onPress={() => setKind('')} testID="saved-pill-all" />
            {kinds.map((k) => (
              <Chip key={k} on={pick === k} label={label(k)} count={list.filter((i) => i.type === k).length} onPress={() => setKind(k)} testID={`saved-pill-${k}`} />
            ))}
          </Chips>
        ) : null}

        {!loading && list.length > 0 ? (
          <View style={styles.btns}>
            <Button size="sm" go icon="t_trip" label={t('plPlanTrip')} onPress={() => router.push('/plan' as never)} testID="build-itinerary-cta" />
            <Button size="sm" icon="share" label={t('svPlanCta')} onPress={() => setShareOpen(true)} testID="plan-trip-cta" />
          </View>
        ) : null}

        {!loading && !error && list.length === 0 && plans.length === 0 ? (
          <Box style={styles.empty} testID="saved-empty">
            <Icon name="heart" size={24} color={c.ink7} />
            <AgText variant="body" color={c.ink7} style={styles.center}>{t('savedEmpty')}</AgText>
            <AgText variant="small" style={styles.center}>{t('svEmptyHint')}</AgText>
            <Button go label={t('mtFind')} onPress={() => router.push('/explore' as never)} />
          </Box>
        ) : null}

        {!loading ? groups.map((k) => {
          const group = list.filter((i) => i.type === k);
          return (
            <View key={k} style={{ gap: 12 }} testID={`saved-group-${k}`}>
              {!pick ? (
                <AgText variant="section" accessibilityRole="header">
                  {label(k)} <AgText variant="small">{group.length}</AgText>
                </AgText>
              ) : null}
              <Grid items={group} n={2} gap={12} render={(it: ListingDTO) => {
                if (STAY_TYPES.has(String(it.type))) {
                  const d = TOWN ? distanceTo(TOWN, it) : null;
                  return <StayCard it={it} km={d ? kmLabel(d) : undefined} testID={`saved-card-${it.id}`}
                    ctaLabel={BOOKABLE.has(String(it.type)) ? t('agReserve') : t('agView')} />;
                }
                return (
                  <View>
                    {SPOT_TYPES.has(String(it.type))
                      ? <SpotCard it={it} testID={`saved-card-${it.id}`} />
                      : <GridTile item={it} width={tileW} />}
                    {!shared ? <View style={styles.heart}><SaveHeart id={it.id} onPhoto testID={`saved-heart-${it.id}`} /></View> : null}
                  </View>
                );
              }} />
            </View>
          );
        }) : null}

        {!shared && plans.length > 0 ? (
          <View style={{ gap: 12 }} testID="saved-plans">
            <AgText variant="section" accessibilityRole="header">
              {t('plKindPlans')} <AgText variant="small">{plans.length}</AgText>
            </AgText>
            {plans.map((p) => (
              <PlanCard key={p.id} plan={p}
                onChange={(np) => setPlans((ps) => (np.viewer?.saved === false ? ps.filter((x) => x.id !== np.id) : ps.map((x) => (x.id === np.id ? np : x))))} />
            ))}
          </View>
        ) : null}
      </Body>

      <AgSheet visible={shareOpen} onClose={() => setShareOpen(false)} title={t('svModalTitle')} testID="saved-share-sheet"
        footer={<Button variant="primary" block center icon="wa" label={t('svShareWa')} onPress={whatsapp} testID="saved-share-wa" />}>
        <View style={{ gap: 12 }}>
          <AgText variant="eyebrow">{t('svModalLabel')}</AgText>
          <AgText variant="small">{t('svModalNote')}</AgText>
          <TextField label={t('svTripName')} value={tripTitle} onChangeText={setTripTitle} testID="saved-trip-name" />
          <Box flat style={{ gap: 4 }}>
            {homestays.length > 0 ? <Line k={t('svStays')} v={homestays.map((h) => h.title).join(', ')} /> : null}
            {drivers.length > 0 ? <Line k={t('svDrivers')} v={drivers.map((d) => d.title).join(', ')} /> : null}
            {others.length > 0 ? <Line k={t('svSpotsCafes')} v={others.map((s) => s.title).join(', ')} /> : null}
          </Box>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <TextField label={t('svShareLink')} value={shareUrl} editable={false} testID="saved-share-link" />
            </View>
            <Button icon={copied ? 'check' : 'share'} label={copied ? t('svCopied') : t('svCopy')} onPress={copy} testID="saved-copy" />
          </View>
        </View>
      </AgSheet>
    </Screen>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  const { c } = useAg();
  return (
    <AgText variant="small" color={c.ink7}>
      <AgText variant="small" color={c.inkStrong} style={{ fontFamily: 'NotoSans_500Medium' }}>{k}:</AgText> {v}
    </AgText>
  );
}

const makeStyles = (_: Ag) => StyleSheet.create({
  page: { gap: 16, paddingTop: 4 },
  center: { textAlign: 'center' },
  empty: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 12, gap: 10 },
  btns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  heart: { position: 'absolute', right: 8, top: 8, zIndex: 3 },
});
