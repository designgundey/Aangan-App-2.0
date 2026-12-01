import { useRouter } from 'expo-router';
import { ArrowSquareOut, CheckCircle, Clock, MapPin, PencilSimple, Plus, Storefront, Trash } from 'phosphor-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { deleteListing } from '@/api/endpoints';
import {
  Body,
  Card,
  hasListingPlans,
  ListingMembershipCard,
  MembershipCard,
  Photo,
  Screen,
  ScreenHeader,
  Touch,
  Txt,
  useToast,
} from '@/components';
import { useMyListings } from '@/data/useMyListings';
import { ListingJourney } from '@/components/ListingJourney';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, radius, touch } from '@/theme';

/**
 * P8 · MY LISTINGS — the provider's own inventory, editable from the phone. Same order and wording
 * as the website's My Listings: header with status and "Add New Listing", the membership card,
 * the three figures, then one card per listing with View, Edit and Delete.
 */
export default function ProviderListings() {
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
  const { state, usingApi } = useStore();
  const { listings, loading, error, reload } = useMyListings();
  const [busyId, setBusyId] = useState<string | null>(null);
  // Card width, for the 4:3 cover photo (the photo needs a height in points).
  const [cardW, setCardW] = useState(0);

  const confirmDelete = (id: string, title: string) => {
    // Deleting takes the listing's bookings with it server-side, so this asks rather than
    // offering an undo it cannot honour.
    Alert.alert(t('deleteListingTitle'), t('deleteListingBody', { title }), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('deleteListingConfirm'),
        style: 'destructive',
        onPress: async () => {
          setBusyId(id);
          try {
            await deleteListing(id);
            reload();
            toast.success('Listing deleted');
          } catch (err) {
            toast.error((err as Error).message || t('deleteListingFailed'));
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  if (!usingApi || !state.signedIn) {
    return (
      <Screen>
        <ScreenHeader title={t('myListings')} />
        <Body>
          <Card style={styles.empty}>
            <Txt size={13} color={colors.textMuted} center>
              {t('listingsNeedAccount')}
            </Txt>
          </Card>
        </Body>
      </Screen>
    );
  }

  const provider = state.provider;
  // As the website: every listing counts as live once the business is active, none before.
  const active = !!provider?.planActive;
  const addNew = () => router.push('/provider/listing-editor');
  const businessType = provider?.role ? provider.role.charAt(0).toUpperCase() + provider.role.slice(1) : '-';

  return (
    <Screen>
      <Body bottomPad={28} contentContainerStyle={{ gap: 12, paddingTop: 14 }}>
        <View>
          {provider?.businessName ? (
            <View style={styles.eyebrow}>
              <Storefront size={13} color={colors.flag} weight="bold" />
              <Txt font="bodyBold" size={11} color={colors.flag} letterSpacing={1.4} numberOfLines={1} style={{ flexShrink: 1 }}>
                {provider.businessName.toUpperCase()}
              </Txt>
            </View>
          ) : null}
          <Txt font="displayBlack" size={25} style={{ letterSpacing: -0.6, marginTop: 2 }}>
            {t('listingsTitle')}
          </Txt>
          <Txt size={13} lineHeight={19} color={colors.textMuted} style={{ marginTop: 3 }}>
            {t('listingsLead')}
          </Txt>
        </View>

        <View style={styles.headActions}>
          <View style={[styles.status, active ? styles.statusActive : styles.statusPending]} testID="listings-status">
            {active ? <CheckCircle size={13} color={colors.pine} weight="bold" /> : <Clock size={13} color="#8A6B04" weight="bold" />}
            <Txt font="bodyBold" size={11.5} color={active ? colors.pine : '#8A6B04'}>
              {active ? t('listingsStatusActive') : t('listingsStatusPending')}
            </Txt>
          </View>
          <Touch accessibilityRole="button" onPress={addNew} style={styles.addPill} testID="add-listing-cta">
            <Plus size={14} color="#FFFFFF" weight="bold" />
            <Txt font="bodyBold" size={12} color="#FFFFFF">{t('addListing')}</Txt>
          </Touch>
          <Touch accessibilityRole="button" onPress={() => router.push('/feed' as never)} style={styles.outlinePill} testID="post-update-cta">
            <PencilSimple size={13} color={colors.ink} weight="bold" />
            <Txt font="bodyBold" size={12} color={colors.ink}>{t('listingsPostUpdate')}</Txt>
          </Touch>
        </View>

        {/* One membership per listing (2026-11-25): each card below carries its own. The business-wide
            card stays only for an older server that sends no per-listing plan. */}
        {hasListingPlans(listings) ? null : <MembershipCard />}

        <View style={styles.figures} testID="listings-figures">
          <View style={[styles.figure, { backgroundColor: colors.pine }]}>
            <Txt font="bodyBold" size={10} color="rgba(255,255,255,0.9)" letterSpacing={1.4}>{t('listingsTotal').toUpperCase()}</Txt>
            <Txt font="displayBlack" size={26} color="#FFFFFF" style={styles.figureValue}>{String(listings.length)}</Txt>
          </View>
          <View style={[styles.figure, { backgroundColor: colors.flag }]}>
            <Txt font="bodyBold" size={10} color="rgba(255,255,255,0.9)" letterSpacing={1.4}>{t('listingsLive').toUpperCase()}</Txt>
            <Txt font="displayBlack" size={26} color="#FFFFFF" style={styles.figureValue}>{String(active ? listings.length : 0)}</Txt>
          </View>
          <View style={[styles.figure, styles.figureWide, { backgroundColor: '#D9A40A' }]}>
            <Txt font="bodyBold" size={10} color="rgba(255,255,255,0.9)" letterSpacing={1.4}>{t('listingsType').toUpperCase()}</Txt>
            <Txt font="displayBold" size={19} color="#FFFFFF" numberOfLines={1} style={styles.figureValue}>{businessType}</Txt>
          </View>
        </View>

        {loading && listings.length === 0 ? (
          <ActivityIndicator color={colors.green} style={{ marginTop: 20 }} />
        ) : null}

        {error ? (
          <Card style={styles.empty}>
            <Txt size={12.5} color={colors.danger} center>
              {error}
            </Txt>
          </Card>
        ) : null}

        {!loading && !error && listings.length < 3 ? <ListingJourney count={listings.length} /> : null}

        {!loading && !error && listings.length === 0 ? (
          <View style={styles.emptyPanel} testID="listings-empty">
            <Txt font="displayBold" size={17} color={colors.ink} center>{t('listingsEmptyTitle')}</Txt>
            <Txt size={12.5} lineHeight={18} color={colors.textMuted} center style={{ marginTop: 4 }}>{t('listingsEmptyBody')}</Txt>
            <Touch accessibilityRole="button" onPress={addNew} style={[styles.addPill, { alignSelf: 'center', marginTop: 16, paddingVertical: 10 }]}>
              <Plus size={15} color="#FFFFFF" weight="bold" />
              <Txt font="bodyBold" size={12.5} color="#FFFFFF">{t('listingsAddFirst')}</Txt>
            </Touch>
          </View>
        ) : null}

        {listings.map((l) => (
          <View key={l.id} style={styles.card} testID={`my-listing-card-${l.id}`}
            onLayout={(e) => { const w = Math.round(e.nativeEvent.layout.width); if (w !== cardW) setCardW(w); }}>
            <View style={styles.cover}>
              {l.image && cardW ? (
                <Photo uri={l.image} width="100%" height={Math.round((cardW * 3) / 4)} radius={0} label={l.title ?? ''} />
              ) : (
                <View style={styles.noPhoto}><Storefront size={32} color={colors.textMuted} /></View>
              )}
              {l.type ? (
                <View style={styles.typeTag}>
                  <Txt font="bodyBold" size={10} color={colors.ink} letterSpacing={0.6}>{l.type.toUpperCase()}</Txt>
                </View>
              ) : null}
            </View>
            <View style={styles.cardBody}>
              <Txt font="displayBold" size={16} numberOfLines={1}>{l.title}</Txt>
              <View style={styles.place}>
                <MapPin size={11} color={colors.pine} weight="bold" />
                <Txt size={12} color={colors.textMuted} numberOfLines={1} style={{ flexShrink: 1 }}>{l.location}</Txt>
              </View>
              {l.price ? (
                <Txt font="bodyBold" size={16} color={colors.pine} style={{ marginTop: 8 }}>
                  ₹{l.price.toLocaleString('en-IN')} <Txt size={11} color={colors.textMuted}>{t('listingsStarting')}</Txt>
                </Txt>
              ) : null}
              {l.plan ? (
                <View style={{ marginTop: 10 }}>
                  <ListingMembershipCard listing={l} onPaid={reload} />
                </View>
              ) : null}
            </View>
            <View style={styles.cardActions}>
              <Touch accessibilityRole="link" onPress={() => router.push((l.type === 'homestay' ? `/stay/${l.id}` : `/listing/${l.id}`) as never)}
                style={styles.action} testID={`view-listing-${l.id}`}>
                <Txt font="bodyBold" size={12} color={colors.pine}>{t('listingsView')}</Txt>
                <ArrowSquareOut size={12} color={colors.pine} weight="bold" />
              </Touch>
              <Touch accessibilityRole="button" accessibilityLabel={t('editListing')}
                onPress={() => router.push(`/provider/listing-editor?id=${l.id}`)} style={styles.action} testID={`edit-listing-${l.id}`}>
                <PencilSimple size={12} color={colors.inkSoft} weight="bold" />
                <Txt font="bodyBold" size={12} color={colors.inkSoft}>{t('listingsEdit')}</Txt>
              </Touch>
              <Touch accessibilityRole="button" accessibilityLabel={t('deleteListingConfirm')} disabled={busyId === l.id}
                onPress={() => confirmDelete(l.id!, l.title ?? '')} style={styles.action} testID={`delete-listing-${l.id}`}>
                {busyId === l.id ? <ActivityIndicator size="small" color={colors.danger} /> : <Trash size={12} color={colors.flag} weight="bold" />}
                <Txt font="bodyBold" size={12} color={colors.flag}>{t('deleteListingConfirm')}</Txt>
              </Touch>
            </View>
          </View>
        ))}
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.chip },
  statusActive: { backgroundColor: 'rgba(0,124,133,0.1)' },
  statusPending: { backgroundColor: 'rgba(240,185,11,0.2)' },
  addPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 15, paddingVertical: 8, borderRadius: radius.chip, backgroundColor: colors.button, minHeight: touch },
  outlinePill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.chip, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, minHeight: touch },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  figure: { flexGrow: 1, flexBasis: '45%', padding: 14, borderRadius: 16 },
  figureWide: { flexBasis: '100%' },
  figureValue: { marginTop: 4 },
  empty: { padding: 20, marginTop: 12 },
  emptyPanel: { padding: 24, borderRadius: 24, backgroundColor: colors.mist },
  card: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cover: { width: '100%', aspectRatio: 4 / 3, backgroundColor: colors.mist },
  noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  typeTag: { position: 'absolute', top: 10, left: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.chip, backgroundColor: 'rgba(255,255,255,0.9)' },
  cardBody: { padding: 16, paddingBottom: 8 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  cardActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(230,232,227,0.5)', marginHorizontal: 16, paddingVertical: 12 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, minHeight: touch },
});
