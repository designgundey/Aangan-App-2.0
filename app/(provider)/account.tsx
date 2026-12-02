import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import {
  Badge,
  Body,
  Card,
  Monogram,
  Screen,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { useI18n } from '@/i18n';
import { kycStateLabel } from '@/lib/kycLabels';
import { rupees, useHostPlanPrice } from '@/lib/prices';
import { useStore } from '@/state/store';
import { radius } from '@/theme';

/** Provider account — plan, business details and the switch back to tourist mode. */
export default function ProviderAccount() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const { t } = useI18n();
  const { state, setMode } = useStore();
  const provider = state.provider;
  const planPrice = rupees(useHostPlanPrice(provider?.role).base);

  const rows: { key: string; label: string; value: string; tone?: string; go?: string }[] = [
    { key: 'refer', label: t('rowReferProvider'), value: `${t('monthFree')} ›`, tone: c.fail, go: '/refer' },
    { key: 'edit', label: t('editBusiness'), value: '›', go: '/provider/edit' },
    { key: 'kyc', label: t('fieldVerification'), value: `${kycStateLabel(t, provider?.kycStatus)} ›`, go: '/provider/kyc' },
    { key: 'listings', label: t('myListings'), value: '›', go: '/provider/listings' },
    { key: 'legal', label: t('legalTitle'), value: '›', go: '/legal' },
  ];

  return (
    <Screen>
      <Body bottomPad={24} contentContainerStyle={{ paddingTop: 16 }}>
        <View style={styles.identity}>
          <Monogram letter={state.user.monogram} size={62} corner={22} fontSize={24} />
          <View style={{ flex: 1 }}>
            <Txt font="displayBlack" size={20} style={{ letterSpacing: -0.3 }}>
              {state.user.name}
            </Txt>
            <Txt size={12} color={c.inkMuted}>
              {state.user.phone}
            </Txt>
          </View>
          {/* Shown unconditionally before. The backend is careful to withhold a verified badge
              from a suspended provider; the app overrode that with a literal. */}
          {provider?.kycStatus === 'verified' && provider?.status === 'active' ? (
            <Badge label={t('verified')} />
          ) : null}
        </View>

        <View style={styles.planCard}>
          <View style={{ flex: 1 }}>
            <Slab size={10} color={'rgba(255,255,255,0.78)' /* soft white on the accent card */} letterSpacing={1}>
              {t('providerPlanLabel')}
            </Slab>
            <Txt font="displayBold" size={15} color={c.onR} style={{ marginTop: 4 }}>
              {provider?.grace
                ? `${t('graceLabel')} · ${t('graceUsedShort', { used: provider.grace.used, limit: provider.grace.limit })}`
                : `${t('hostPlanShort', { price: planPrice })} · ${provider?.planLive === false ? t('hostPlanBadgeLapsed') : provider?.planActive ? t('active') : t('kycStatusPending')}`}
            </Txt>
            <Txt size={11} color={'rgba(255,255,255,0.78)' /* soft white on the accent card */} style={{ marginTop: 2 }}>
              {provider?.businessName}
            </Txt>
          </View>
        </View>

        <Card style={styles.rows}>
          {rows.map((row, i) => (
            <Touch
              key={row.key}
              accessibilityRole="button"
              accessibilityLabel={row.label}
              onPress={row.go ? () => router.push(row.go as never) : undefined}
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
      </Body>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  planCard: {
    marginTop: 14,
    backgroundColor: c.r,
    borderRadius: radius.card,
    paddingHorizontal: 17,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  rows: { marginTop: 11, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: c.hairline },
});
