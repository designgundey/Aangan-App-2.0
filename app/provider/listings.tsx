import { useRouter } from 'expo-router';
import { PencilSimple, Trash } from 'phosphor-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { deleteListing } from '@/api/endpoints';
import {
  Body,
  Card,
  Photo,
  PrimaryButton,
  Screen,
  ScreenHeader,
  Slab,
  Touch,
  Txt,
  useToast,
} from '@/components';
import { useMyListings } from '@/data/useMyListings';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, gutter, radius } from '@/theme';

/** P8 · MY LISTINGS — the provider's own inventory, editable from the phone. */
export default function ProviderListings() {
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
  const { state, usingApi } = useStore();
  const { listings, loading, error, reload } = useMyListings();
  const [busyId, setBusyId] = useState<string | null>(null);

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

  return (
    <Screen>
      <ScreenHeader title={t('myListings')} />
      <Body bottomPad={28} contentContainerStyle={{ gap: 11, paddingTop: 8 }}>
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

        {!loading && !error && listings.length === 0 ? (
          <Card style={styles.empty}>
            <Txt size={13} color={colors.textMuted} center>
              {t('noListingsYet')}
            </Txt>
          </Card>
        ) : null}

        {listings.map((l) => (
          <Card key={l.id} style={styles.row}>
            {l.image ? (
              <Photo uri={l.image} width={64} height={64} radius={14} label={l.title ?? ''} />
            ) : (
              <View style={styles.noPhoto}>
                <Txt size={18} color={colors.textFaint}>
                  🏔
                </Txt>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Txt font="bodyBold" size={14} numberOfLines={1}>
                {l.title}
              </Txt>
              <Txt size={11.5} color={colors.textMuted} numberOfLines={1} style={{ marginTop: 2 }}>
                {l.location}
              </Txt>
              <Txt font="bodyBold" size={12.5} color={colors.green} style={{ marginTop: 3 }}>
                {l.price ? `₹${l.price.toLocaleString('en-IN')}` : t('noPriceSet')}
              </Txt>
            </View>
            <View style={styles.actions}>
              <Touch
                accessibilityRole="button"
                accessibilityLabel={t('editListing')}
                onPress={() => router.push(`/provider/listing-editor?id=${l.id}`)}
                style={styles.iconBtn}
              >
                <PencilSimple size={16} color={colors.text} />
              </Touch>
              <Touch
                accessibilityRole="button"
                accessibilityLabel={t('deleteListingConfirm')}
                disabled={busyId === l.id}
                onPress={() => confirmDelete(l.id!, l.title ?? '')}
                style={styles.iconBtn}
              >
                {busyId === l.id ? (
                  <ActivityIndicator size="small" color={colors.danger} />
                ) : (
                  <Trash size={16} color={colors.danger} />
                )}
              </Touch>
            </View>
          </Card>
        ))}

        <Slab style={{ marginTop: 8 }}>{t('addListingLabel')}</Slab>
        <PrimaryButton
          label={t('addListing')}
          onPress={() => router.push('/provider/listing-editor')}
        />
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { padding: 20, marginTop: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 13,
    paddingVertical: 12,
  },
  noPhoto: {
    width: 64,
    height: 64,
    borderRadius: 14,
    backgroundColor: colors.phA,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', gap: 4 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
