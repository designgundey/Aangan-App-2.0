import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ApiError, isApiEnabled } from '@/api/client';
import { fetchMyPlans, type TripPlan } from '@/api/plans';
import { listFavorites } from '@/api/endpoints';
import type { ListingDTO } from '@/api/types';
import { Body, Card, Photo, PrimaryButton, Screen, ScreenHeader, Touch, Txt } from '@/components';
import { inr } from '@/data/search';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { radius } from '@/theme';
import { Button, PageHead, useAg } from '@/ag';
import { PlanCard } from '@/components/plans/PlanCard';

/**
 * Saved listings.
 *
 * Saving was already fully wired — the hearts worked, the ids synced from /favorites/ids, and
 * the profile row showed a live count — but there was nowhere to go and see them:
 * `listFavorites` was implemented and called from no screen, and the count had no tap handler.
 * Saving is one of the three things the ₹1 pass is sold on, so this is the screen that makes
 * that claim true.
 */
export default function SavedScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { c } = useAg();
  const { state } = useStore();

  const [items, setItems] = useState<ListingDTO[]>([]);
  const [loading, setLoading] = useState(isApiEnabled() && state.signedIn);
  const [error, setError] = useState<string | null>(null);
  // Trip plans saved with their heart (website Saved: the "Trip plans" section).
  const [plans, setPlans] = useState<TripPlan[]>([]);

  const load = useCallback(async () => {
    if (!isApiEnabled() || !state.signedIn) {
      setLoading(false);
      return;
    }
    setError(null);
    fetchMyPlans().then((m) => setPlans(m.saved)).catch(() => setPlans([]));
    try {
      setItems(await listFavorites());
    } catch (err) {
      // A 402 here means the pass has lapsed — the server gates saving behind it, so say that
      // rather than showing a generic failure on a list the traveller knows they filled.
      setError(
        err instanceof ApiError && err.isSupportRequired ? t('savedNeedsPass') : (err as Error).message
      );
    } finally {
      setLoading(false);
    }
  }, [state.signedIn, t]);

  useEffect(() => {
    void load();
  }, [load]);

  // The list is fetched once, on open. A heart un-filled on a detail page and then backed out of
  // would leave its listing here until the next visit, so follow the store's ids as well.
  const shown = items.filter((i) => state.savedIds.includes(i.id));

  if (!state.signedIn && isApiEnabled()) {
    return (
      <Screen>
        <ScreenHeader />
        <Body>
          <PageHead eyebrow={t('agYourFavourites')} title={t('agTabSaved')} />
          <Card style={styles.empty}>
            <Txt size={13} lineHeight={20} color={c.inkMuted} center>
              {t('savedNeedsAccount')}
            </Txt>
            <PrimaryButton
              label={t('sendCode')}
              onPress={() => router.push('/(onboarding)/login')}
              style={{ marginTop: 14 }}
            />
          </Card>
        </Body>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={28} contentContainerStyle={{ gap: 11, paddingTop: 8 }}>
        <PageHead eyebrow={t('agYourFavourites')} title={t('agTabSaved')} />
        {/* As the website: how many places, under the title. */}
        {!loading && !error ? (
          <Txt size={13} color={c.inkMuted}>
            {shown.length === 1 ? t('savedCountOne') : t('savedCountOther', { count: shown.length })}
          </Txt>
        ) : null}
        {loading ? <ActivityIndicator color={c.r} style={{ marginTop: 24 }} /> : null}

        {!loading && shown.length > 0 ? (
          <Button size="sm" go icon="t_trip" label={t('plPlanTrip')} onPress={() => router.push('/plan' as never)} testID="build-itinerary-cta" />
        ) : null}

        {!loading && error ? (
          <Card style={styles.empty}>
            <Txt size={13} lineHeight={20} color={c.fail} center>
              {error}
            </Txt>
          </Card>
        ) : null}

        {!loading && !error && shown.length === 0 && plans.length === 0 ? (
          <Card style={styles.empty}>
            <Txt size={13} lineHeight={20} color={c.inkMuted} center>
              {t('savedEmpty')}
            </Txt>
          </Card>
        ) : null}

        {shown.map((item) => (
          <Touch
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            // Only homestays have a detail screen so far; the rest open on the category they
            // belong to rather than a route that does not exist.
            onPress={() =>
              item.type === 'homestay'
                ? router.push(`/stay/${item.id}` as never)
                : router.push(routeForType(item.type) as never)
            }
          >
            <Card style={styles.row}>
              <Photo uri={item.image} label={item.title} width={84} height={84} radius={radius.tile} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt font="bodyBold" size={14} numberOfLines={1}>
                  {item.title}
                </Txt>
                <Txt size={11.5} color={c.inkMuted} numberOfLines={1} style={{ marginTop: 2 }}>
                  {item.location}
                </Txt>
                {item.price > 0 ? (
                  <Txt font="bodyBold" size={13} color={c.r} style={{ marginTop: 5 }}>
                    {inr(item.price)}
                  </Txt>
                ) : null}
              </View>
            </Card>
          </Touch>
        ))}

        {plans.length > 0 ? (
          <View style={{ gap: 12, marginTop: 8 }} testID="saved-plans">
            <Txt font="bodyBold" size={18}>
              {t('plKindPlans')} <Txt size={14} color={c.inkMuted}>{plans.length}</Txt>
            </Txt>
            {plans.map((p) => (
              <PlanCard key={p.id} plan={p}
                onChange={(np) => setPlans((list) => (np.viewer?.saved === false ? list.filter((x) => x.id !== np.id) : list.map((x) => (x.id === np.id ? np : x))))} />
            ))}
          </View>
        ) : null}
      </Body>
    </Screen>
  );
}

/**
 * Every type now goes to the one category screen, as on the site. The old
 * Rides, Eat, Nature and Culture destinations were app-only groupings.
 */
function routeForType(type: string): string {
  return `/category/${type}`;
}

const styles = StyleSheet.create({
  empty: { padding: 22, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 },
});
