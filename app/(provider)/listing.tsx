import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  Badge,
  Card,
  Monogram,
  Placeholder,
  ProgressBar,
  Screen,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { useMyListings } from '@/data/useMyListings';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, gutter, radius } from '@/theme';

const COMPLETENESS = 0.82;

/** P7 · PROVIDER PROFILE / LISTING EDITOR */
export default function ProviderListing() {
  const router = useRouter();
  const { t } = useI18n();
  const { state } = useStore();
  const { listings } = useMyListings();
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
      value: `${provider?.kycStatus ?? t('kycStatusPending')} ›`,
      route: '/provider/kyc',
    },
    { key: 'calendar', label: t('rowCalendar'), value: '›' },
    { key: 'payout', label: t('rowPayout'), value: `${provider?.upi ?? ''} ›` },
    { key: 'refer', label: t('rowReferProvider'), value: t('monthFree'), tone: colors.orange },
  ];

  return (
    <Screen edges="none">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View>
          <Placeholder label="cover photo — homestay exterior" height={150} />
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
              <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
                {state.user.name.split(' ')[0]} · {t('hostSince')} 2019
              </Txt>
            </View>
            <Badge label={t('verified')} />
          </View>

          <Card style={styles.completeness}>
            <View style={styles.rowBetween}>
              <Txt font="bodySemi" size={12}>
                {t('listingCompleteness')}
              </Txt>
              <Txt font="displayBold" size={13} color={colors.orange}>
                {Math.round(COMPLETENESS * 100)}%
              </Txt>
            </View>
            <View style={{ marginTop: 8 }}>
              <ProgressBar value={COMPLETENESS} height={7} color={colors.orange} />
            </View>
            <Txt size={11} color={colors.textFaint} style={{ marginTop: 7 }}>
              {t('completenessHint')}
            </Txt>
          </Card>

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
                  color={row.tone ?? colors.textFaint}
                >
                  {row.value}
                </Txt>
              </Touch>
            ))}
          </Card>

          <View style={styles.planCard}>
            <View style={{ flex: 1 }}>
              <Slab size={10} color={colors.sage} letterSpacing={1}>
                {t('providerPlanLabel')}
              </Slab>
              <Txt font="displayBold" size={13.5} color={colors.lime} style={{ marginTop: 3 }}>
                ₹99/year · renews 12 May 2027
              </Txt>
            </View>
            <View style={styles.ghostBtn}>
              <Txt font="bodyBold" size={11.5} color={colors.cream}>
                {t('manage')}
              </Txt>
            </View>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: {
    position: 'absolute',
    bottom: -26,
    left: gutter,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: colors.bg,
  },
  body: { paddingHorizontal: gutter, paddingTop: 34 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  completeness: { marginTop: 13, paddingHorizontal: 15, paddingVertical: 12 },
  rows: { marginTop: 11, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  planCard: {
    marginTop: 11,
    backgroundColor: colors.ink,
    borderRadius: radius.cardSm,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ghostBtn: {
    borderWidth: 1,
    borderColor: colors.onDarkLine,
    borderRadius: radius.chip,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
});
