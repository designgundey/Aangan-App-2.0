import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Switch, View } from 'react-native';

import { AgText, Button, Chip, Chips, Icon, SeeAll, Status, useAg, useAgStyles, type Ag } from '@/ag';
import { setListingTaking } from '@/api/endpoints';
import { Body, Card, Photo, Screen, ScreenHeader, Touch, Txt, useToast } from '@/components';
import { useMyListings } from '@/data/useMyListings';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import { groupListings, isTaking, offerCount, photoCount, type TakingFilter } from '@/lib/myListings';
import { photoGoalFor } from '@/lib/setupForm';
import { BAND_ICON } from '@/provider/bookings/bookingStage';
import { useStore } from '@/state/store';

/** Each kind's name, as the website's sign-up wizard names it (ob.wz.t_<kind>). */
const KIND_KEY: Record<string, StringKey> = {
  homestay: 'mlKindHomestay',
  driver: 'mlKindDriver',
  guide: 'mlKindGuide',
  cafe: 'mlKindCafe',
  shop: 'mlKindShop',
};

/** What each kind's offers are called on its card ("Rooms · 3"). */
const OFFER_KEY: Record<string, StringKey> = {
  homestay: 'mlOfferRooms',
  cafe: 'mlOfferMenu',
  shop: 'mlOfferGoods',
  guide: 'mlOfferServices',
  driver: 'mlOfferRoutes',
};

/** "Add another <kind>", the shortcut for another of the business's own kind. */
const ADD_ANOTHER_KEY: Record<string, StringKey> = {
  homestay: 'mlAddAnotherHomestay',
  driver: 'mlAddAnotherDriver',
  guide: 'mlAddAnotherGuide',
  cafe: 'mlAddAnotherCafe',
  shop: 'mlAddAnotherShop',
};

/**
 * Account → My Listings, as the website's pages/MyListings.tsx: every listing the business runs, of
 * any kind, as cards with what a host checks at a glance (status, price, what it offers, photos, new
 * requests), grouped by kind and filterable by whether it is taking bookings. Each card has its own
 * Taking bookings switch, saved at once. A card opens the listing's editor, where it is edited (on
 * the website a listing is also deleted on its own page, not from this list). Memberships are per
 * listing, on the dashboard's listing cards and each listing's editor, so none shows here. Adding
 * goes through the sign-up wizard in its add mode.
 */
export default function ProviderListings() {
  const router = useRouter();
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const toast = useToast();
  const { state, usingApi } = useStore();
  const { listings, bookings, loading, error, reload } = useMyListings();
  const [filter, setFilter] = useState<TakingFilter>('all');
  const [switching, setSwitching] = useState<string | null>(null);
  // Card width, for the 4:3 cover photo (the photo needs a height in points).
  const [cardW, setCardW] = useState(0);

  // Back from a listing's editor or the wizard: re-read, so a new or changed listing shows.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focused.current) {
        focused.current = true;
        return;
      }
      reload();
    }, [reload])
  );

  const provider = state.provider;
  const type = provider?.role ?? '';
  const live = provider?.status === 'active';

  // This business's own listings (a listing an admin made for the bare user carries no provider id).
  const all = useMemo(
    () => listings.filter((l) => l.id && (!provider?.id || !l.provider_id || l.provider_id === provider.id)),
    [listings, provider?.id]
  );
  const groups = useMemo(() => groupListings(all, type, filter), [all, type, filter]);
  const nOff = all.filter((l) => !isTaking(l)).length;

  // The same switch as on the profile and the listing's editor: saved at once, the one the server checks.
  const setTaking = async (id: string, on: boolean) => {
    setSwitching(id);
    try {
      await setListingTaking(id, on);
      reload();
    } catch (err) {
      toast.error((err as Error).message || t('mlCouldNotSave'));
    } finally {
      setSwitching(null);
    }
  };

  if (!usingApi || !state.signedIn) {
    return (
      <Screen>
        <ScreenHeader title={t('myListings')} />
        <Body>
          <Card style={styles.empty}>
            <Txt size={13} color={c.inkMuted} center>
              {t('listingsNeedAccount')}
            </Txt>
          </Card>
        </Body>
      </Screen>
    );
  }

  const filters: [TakingFilter, string][] = [
    ['all', `${t('mlFilterAll')} · ${all.length}`],
    ['on', `${t('mlTaking')} · ${all.length - nOff}`],
    ['off', `${t('mlPaused')} · ${nOff}`],
  ];

  return (
    <Screen>
      <Body bottomPad={28} contentContainerStyle={{ gap: 16, paddingTop: 14 }}>
        <View testID="my-listings">
          <SeeAll label={t('mlBusinessProfile')} onPress={() => router.push('/provider/profile')} testID="to-business-profile" />
          <AgText variant="pageTitle" accessibilityRole="header" style={{ marginTop: 6 }}>
            {t('mlYourListings')} <AgText variant="pageTitle" color={c.inkMuted}>{String(all.length)}</AgText>
          </AgText>
          <AgText variant="small" style={{ marginTop: 6 }}>{t('mlListingsNote')}</AgText>
        </View>

        {/* The same two ways to add as on the profile: another of the business's own kind, or any kind. */}
        <View style={styles.row}>
          {type && ADD_ANOTHER_KEY[type] ? (
            <Button
              size="sm"
              icon={type === 'driver' ? 'car' : 'home'}
              label={t(ADD_ANOTHER_KEY[type])}
              onPress={() => router.push(`/provider/setup?add=1&kind=${type}` as never)}
              testID="add-another-cta"
            />
          ) : null}
          <Button size="sm" icon="plus" label={t('mlAddListing')} onPress={() => router.push('/provider/setup?add=1' as never)} testID="add-listing-cta" />
          <Button size="sm" variant="text" label={t('mlPostUpdate')} onPress={() => router.push('/feed' as never)} testID="post-update-cta" />
        </View>

        {/* Filter by Taking bookings, shown once there is something to tell apart. */}
        {all.length > 1 ? (
          <Chips>
            {filters.map(([key, label]) => (
              <Chip key={key} label={label} on={filter === key} onPress={() => setFilter(key)} testID={`listings-filter-${key}`} />
            ))}
          </Chips>
        ) : null}

        {loading && listings.length === 0 ? <ActivityIndicator color={c.r} style={{ marginTop: 20 }} /> : null}

        {error ? (
          <Card style={styles.empty}>
            <Txt size={12.5} color={c.fail} center>
              {error}
            </Txt>
          </Card>
        ) : null}

        {!loading && !error && groups.length === 0 ? (
          <AgText variant="small" testID="listings-empty">{t('mlNoListings')}</AgText>
        ) : null}

        {groups.map(([kind, group]) => (
          <View key={kind} style={{ gap: 12 }} testID={`listings-group-${kind}`}>
            <AgText variant="eyebrow">{`${KIND_KEY[kind] ? t(KIND_KEY[kind]) : kind} · ${group.length}`}</AgText>
            {group.map((l) => {
              const id = String(l.id);
              const kindOf = String(l.type ?? '');
              const on = isTaking(l);
              const offers = offerCount(l);
              const pics = photoCount(l);
              const goal = photoGoalFor(kindOf);
              const asks = bookings.filter((b) => b.listing_id === id && b.awaiting_host).length;
              const price = Number(l.price) || 0;
              const open = () => router.push(`/provider/listing-editor?id=${id}`);
              return (
                <View
                  key={id}
                  style={styles.card}
                  testID={`my-listing-card-${id}`}
                  onLayout={(e) => {
                    const w = Math.round(e.nativeEvent.layout.width);
                    if (w !== cardW) setCardW(w);
                  }}
                >
                  <Touch accessibilityRole="button" accessibilityLabel={l.title ?? ''} onPress={open} style={styles.cover} testID={`listing-photo-${id}`}>
                    {l.image && cardW ? (
                      <Photo uri={l.image} width="100%" height={Math.round((cardW * 3) / 4)} radius={0} label={l.title ?? ''} />
                    ) : (
                      <View style={styles.noPhoto}>
                        <Icon name={BAND_ICON[kindOf] ?? 'home'} size={32} color={c.inkMuted} />
                      </View>
                    )}
                  </Touch>
                  <View style={styles.cardBody}>
                    <View style={styles.tag}>
                      <Icon name={BAND_ICON[kindOf] ?? 'home'} size={14} color={c.r} />
                      <AgText variant="tag" color={c.r}>{KIND_KEY[kindOf] ? t(KIND_KEY[kindOf]) : kindOf}</AgText>
                    </View>
                    <Txt font="displayBold" size={16} numberOfLines={2}>{l.title}</Txt>
                    <AgText variant="small" numberOfLines={1}>
                      {`${l.location ?? ''}${price > 0 ? ` · ${t('mlFrom')} ₹${price.toLocaleString('en-IN')}` : ''}`}
                    </AgText>
                    {/* What a host checks at a glance, one short line each. */}
                    <View style={{ gap: 2 }}>
                      <AgText variant="small">{`${OFFER_KEY[kindOf] ? t(OFFER_KEY[kindOf]) : ''} · ${offers}`}</AgText>
                      <AgText variant="small" color={goal && pics < goal ? c.pending : undefined}>
                        {`${t('mlPhotos')} · ${goal ? `${pics} / ${goal}` : pics}`}
                      </AgText>
                      {asks > 0 ? <AgText variant="small" color={c.r}>{`${t('mlNewRequests')} · ${asks}`}</AgText> : null}
                    </View>
                    <View style={styles.row}>
                      <Status tone={!live ? 'pending' : on ? 'ok' : 'no'} testID={`listing-status-${id}`}>
                        {!live ? t('mlPendingReview') : on ? t('mlLive') : t('mlPaused')}
                      </Status>
                    </View>
                    <View style={[styles.row, { alignItems: 'center' }]}>
                      <Button size="sm" go icon="person" label={t('mlEdit')} onPress={open} testID={`edit-listing-${id}`} />
                      <Button
                        size="sm"
                        icon="globe"
                        label={t('mlView')}
                        onPress={() => router.push((kindOf === 'homestay' ? `/stay/${id}` : `/listing/${id}`) as never)}
                        testID={`view-listing-${id}`}
                      />
                      {asks > 0 ? (
                        <Button size="sm" icon="t_trip" label={t('mlBookings')} onPress={() => router.push('/(provider)/bookings' as never)} />
                      ) : null}
                      <View style={{ flexGrow: 1 }} />
                      <Switch
                        value={on}
                        disabled={switching === id}
                        onValueChange={(v) => void setTaking(id, v)}
                        accessibilityLabel={`${t('mlTaking')}: ${l.title ?? ''}`}
                        trackColor={{ true: c.r, false: c.hairline }}
                        thumbColor="#FFFFFF" // the switch knob stays white on the track, on or off
                        testID={`listing-taking-${id}`}
                      />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </Body>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  empty: { padding: 20, marginTop: 12 },
  card: { backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, overflow: 'hidden' },
  cover: { width: '100%', aspectRatio: 4 / 3, backgroundColor: c.soft },
  noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  cardBody: { padding: 16, gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
