import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import {
  Badge,
  Card,
  hasListingPlans,
  ListingMembershipCard,
  MembershipCard,
  Monogram,
  Photo,
  Screen,
  Touch,
  Txt,
} from '@/components';
import { useMyListings } from '@/data/useMyListings';
import { useI18n } from '@/i18n';
import { kycStateLabel } from '@/lib/kycLabels';
import { useStore } from '@/state/store';
import { useNavClearance } from '@/components/useNavClearance';
import { gutter } from '@/theme';

/** P7 · PROVIDER PROFILE / LISTING EDITOR */
export default function ProviderListing() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const navClear = useNavClearance();
  const router = useRouter();
  const { t } = useI18n();
  const { state } = useStore();
  const { listings, reload } = useMyListings();
  const provider = state.provider;

  // Two of these now go somewhere real. The rest stay as they were — a calendar and a payout
  // account are features the backend has no model for yet, and a row that navigates nowhere is
  // more honest than one that opens an empty screen.
  const rows: {
    key: string;
    label: string;
    value: string;
    tone?: string;
    route?: string;
  }[] = [
    {
      key: 'listings',
      label: t('myListings'),
      value: `${listings.length} ›`,
      route: '/provider/listings',
    },
    {
      key: 'verification',
      label: t('fieldVerification'),
      value: `${kycStateLabel(t, provider?.kycStatus)} ›`,
      route: '/provider/kyc',
    },
    {
      key: 'refer',
      label: t('rowReferProvider'),
      value: t('monthFree'),
      tone: c.fail,
      route: '/refer',
    },
  ];

  return (
    <Screen edges="none">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: navClear + 24 }}>
        <View>
          <Photo
            uri={listings[0]?.image}
            label={provider?.businessName ?? t('myListings')}
            height={150}
          />
          <View style={styles.avatar}>
            <Monogram
              letter={(provider?.businessName ?? 'N').charAt(0)}
              size={64}
              corner={22}
              fontSize={24}
            />
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Txt font="displayBlack" size={19} style={{ letterSpacing: -0.3 }}>
                {provider?.businessName}
              </Txt>
              <Txt size={12} color={c.inkMuted} style={{ marginTop: 2 }}>
                {state.user.name}
              </Txt>
            </View>
            {provider?.status === 'active' && provider?.kycStatus === 'verified' ? (
              <Badge label={t('verified')} />
            ) : provider?.approvalPending ? (
              <Badge label={t('approvalPendingBadge')} />
            ) : null}
          </View>

          <Card style={styles.rows}>
            {rows.map((row, i) => (
              <Touch
                key={row.key}
                accessibilityRole="button"
                accessibilityLabel={row.label}
                onPress={row.route ? () => router.push(row.route as never) : undefined}
                style={[styles.row, i < rows.length - 1 && styles.rowDivider]}
              >
                <Txt font="bodySemi" size={13} style={{ flex: 1 }}>
                  {row.label}
                </Txt>
                <Txt
                  font={row.tone ? 'bodyBold' : 'body'}
                  size={12}
                  color={row.tone ?? c.inkFaint}
                >
                  {row.value}
                </Txt>
              </Touch>
            ))}
          </Card>

          {/* One membership per listing (2026-11-25), as the website's dashboard listing cards and each
              listing's page: its own free start, year and card number, paid or renewed on its own. The
              business-wide card shows only for an older server that sends no per-listing plan. */}
          {hasListingPlans(listings) ? (
            listings.filter((l) => l.plan).map((l) => (
              <View key={l.id} style={styles.member} testID={`listing-plan-${l.id}`}>
                <Txt font="bodyBold" size={13} color={c.inkStrong} numberOfLines={1}>{l.title}</Txt>
                <ListingMembershipCard listing={l} onPaid={reload} />
              </View>
            ))
          ) : listings.length ? (
            <View style={styles.member}>
              <MembershipCard />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  avatar: {
    position: 'absolute',
    bottom: -26,
    left: gutter,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: c.page,
  },
  body: { paddingHorizontal: gutter, paddingTop: 34 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  rows: { marginTop: 11, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: c.hairline },
  member: { marginTop: 11, gap: 6 },
});
