import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import {
  Badge,
  Card,
  Monogram,
  Photo,
  Screen,
  Slab,
  Touch,
  Txt,
  useToast,
} from '@/components';
import { useMyListings } from '@/data/useMyListings';
import { useI18n } from '@/i18n';
import { kycStateLabel } from '@/lib/kycLabels';
import { rupees, useHostPlanPrice } from '@/lib/prices';
import { renewalState } from '@/lib/hostPlan';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';
import { useNavClearance } from '@/components/useNavClearance';
import { gutter, radius, touch } from '@/theme';

/** P7 · PROVIDER PROFILE / LISTING EDITOR */
export default function ProviderListing() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const navClear = useNavClearance();
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
  const { state, renewProvider } = useStore();
  const [renewing, setRenewing] = useState(false);
  const { listings } = useMyListings();
  const provider = state.provider;
  const planPrice = rupees(useHostPlanPrice(provider?.role).base);

  const renew = async () => {
    setRenewing(true);
    try {
      await renewProvider();
    } catch (err) {
      // Dismissing the checkout sheet is a decision, not a fault. Anything else is shown.
      if (!(err instanceof PaymentCancelled)) toast.error((err as Error).message || t('renewPlan'));
    } finally {
      setRenewing(false);
    }
  };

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

          <View style={styles.planCard}>
            <View style={{ flex: 1 }}>
              <Slab size={10} color={'rgba(255,255,255,0.78)' /* soft white on the accent card */} letterSpacing={1}>
                {t('providerPlanLabel')}
              </Slab>
              <Txt font="displayBold" size={13.5} color={c.onR} style={{ marginTop: 3 }}>
                {provider?.grace
                ? `${t('graceLabel')} · ${t('graceUsedShort', { used: provider.grace.used, limit: provider.grace.limit })}`
                : `${t('hostPlanShort', { price: planPrice })} · ${provider?.planLive === false ? t('hostPlanBadgeLapsed') : provider?.planActive ? t('active') : t('kycStatusPending')}`}
              </Txt>
            </View>
            {provider && renewalState(provider) !== 'closed' ? (
              <Touch
                accessibilityRole="button"
                disabled={renewing || !provider?.planActive}
                onPress={() => void renew()}
                style={styles.ghostBtn}
              >
                <Txt font="bodyBold" size={11.5} color={c.onR}>
                  {renewing ? t('renewingPlan') : t('renewPlan')}
                </Txt>
              </Touch>
            ) : null}
          </View>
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
  planCard: {
    marginTop: 11,
    backgroundColor: c.r,
    borderRadius: radius.cardSm,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ghostBtn: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.30)', // white line on the accent card
    borderRadius: radius.chip,
    paddingHorizontal: 13,
    paddingVertical: 6,
    minHeight: touch,
    justifyContent: 'center',
  },
});
