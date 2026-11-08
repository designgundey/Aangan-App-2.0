import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Check, Gift, Lock, Medal, ShareNetwork, Ticket, WhatsappLogo } from 'phosphor-react-native';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Platform, ScrollView, Share, StyleSheet, View } from 'react-native';

import { isApiEnabled } from '@/api/client';
import { getReferrals } from '@/api/endpoints';
import { Card, ProgressBar, Screen, ScreenHeader, Touch, Txt } from '@/components';
import { REFERRAL_TIERS, tierFor, type ReferralTier } from '@/data/referralTiers';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { useNavClearance } from '@/components/useNavClearance';
import { colors, radius, touch } from '@/theme';
import { InviteHostCard } from '@/provider/InviteHostCard';

/** WhatsApp's own green, for the one button that opens WhatsApp. */
const WHATSAPP = '#1F8F6A';

/**
 * 15 · REFER AND EARN.
 *
 * The code and the friend count come from the server (`GET /api/users/me/referrals`), and the
 * count decides which tier is shown as yours.
 *
 * The tiers and their rewards are display only for now (src/data/referralTiers.ts): the backend
 * issues a percentage voucher per referral; those are listed under "Ready to use" and applied on
 * the booking screen. The tier perks themselves are not issued yet.
 */
export default function ReferScreen() {
  const navClear = useNavClearance();
  const { t } = useI18n();
  const router = useRouter();
  const { state, setReferrals, syncVouchers } = useStore();
  const [copied, setCopied] = useState(false);

  const live = isApiEnabled();
  // An invite code belongs to an account. A guest used to call the protected
  // endpoint anyway, receive a 401, and see the misleading "not available"
  // fallback instead of a way to get their own code.
  const needsAccount = live && !state.signedIn;
  const [remote, setRemote] = useState<{ code: string; joined: number } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!live || needsAccount) return;
    let cancelled = false;
    setFailed(false);
    getReferrals()
      .then((r) => {
        if (cancelled) return;
        setRemote({ code: r.code, joined: r.joined });
        // Keep the profile's "N joined" in step with what this screen just read.
        setReferrals(r.joined);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
      
    syncVouchers().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [live, needsAccount, setReferrals]);

  // Only ever the server's code. One made up on the phone would be shared, typed in by a friend,
  // and matched to nobody, so while it loads or if it fails there is no code to copy or share.
  const code = live && !needsAccount ? remote?.code ?? '' : '';
  const joined = live ? remote?.joined ?? 0 : state.referrals;
  const { tier, next, progress } = tierFor(joined);
  const inviteText = t('referInviteText', { code });

  const copy = async () => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const share = async (channel?: 'whatsapp') => {
    if (!code) return;
    if (channel === 'whatsapp' && Platform.OS !== 'web') {
      const url = `whatsapp://send?text=${encodeURIComponent(inviteText)}`;
      const can = await Linking.canOpenURL(url).catch(() => false);
      if (can) {
        void Linking.openURL(url);
        return;
      }
    }
    try {
      await Share.share({ message: inviteText });
    } catch {
      Alert.alert(t('referTitle'), inviteText);
    }
  };

  const steps = [t('referStep1'), t('referStep2'), t('referStep3')];

  return (
    <Screen>
      <ScreenHeader title={t('referTitle')} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: navClear + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Tier + code */}
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={[styles.heroBadge, { backgroundColor: tier.accent }]}>
              <Medal size={24} color="#FFFFFF" weight="fill" />
            </View>
            <View style={{ flex: 1 }}>
              <Txt font="bodyBold" size={10.5} color={colors.sage} style={{ letterSpacing: 1.4 }}>
                {t('referYourTier')}
              </Txt>
              <Txt font="displayBlack" size={22} color={colors.cream} style={{ marginTop: 1 }}>
                {tier.name}
              </Txt>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Txt font="displayBlack" size={22} color={colors.cream}>
                {joined}
              </Txt>
              <Txt size={11} color={colors.textOnDarkFaint}>
                {t('referRewardsUnlocked')}
              </Txt>
            </View>
          </View>

          <View style={[styles.inlineBetween, { marginTop: 18 }]}>
            <Txt size={12.5} color={colors.textOnDarkSoft}>
              {next
                ? t('referProgress', { joined, target: next.min })
                : t('referProgressTop', { joined })}
            </Txt>
            <Txt size={12.5} color={colors.textOnDarkSoft}>
              {next ? t('referNextTier', { name: next.name }) : t('referTopTier')}
            </Txt>
          </View>
          <View style={{ marginTop: 8 }}>
            <ProgressBar value={progress} height={6} color={colors.gold} track="rgba(255,255,255,0.15)" />
          </View>

          <View style={styles.codeBox}>
            {code ? (
              <>
                <Txt font="displayBold" size={17} color={colors.cream} style={{ flex: 1, letterSpacing: 1.6 }}>
                  {code}
                </Txt>
                <Touch accessibilityRole="button" accessibilityLabel={t('copy')} onPress={copy} style={styles.copyBtn}>
                  {copied ? <Check size={14} color={colors.cream} weight="bold" /> : null}
                  <Txt font="bodyBold" size={12.5} color={colors.cream}>
                    {copied ? t('copied') : t('copy')}
                  </Txt>
                </Touch>
              </>
            ) : (
              <View style={{ flex: 1, gap: 8 }}>
                <Txt size={12.5} color={colors.textOnDarkMuted}>
                  {needsAccount ? t('referNeedsAccount') : failed ? t('referUnavailable') : t('referLoading')}
                </Txt>
                {needsAccount ? (
                  <Touch
                    accessibilityRole="button"
                    accessibilityLabel={t('signIn')}
                    onPress={() => router.push('/(onboarding)/login?next=%2Frefer' as never)}
                    style={styles.signInBtn}
                  >
                    <Txt font="bodyBold" size={12.5} color={colors.cream}>
                      {t('signIn')}
                    </Txt>
                  </Touch>
                ) : null}
              </View>
            )}
          </View>
        </View>

        {/* Share */}
        <View style={styles.shareRow}>
          <Touch
            accessibilityRole="button"
            disabled={!code}
            onPress={() => share('whatsapp')}
            style={[styles.waBtn, !code && styles.disabled]}
          >
            <WhatsappLogo size={20} color={colors.cream} weight="bold" />
            <Txt font="bodyBold" size={15} color={colors.cream}>
              {t('referShareWhatsApp')}
            </Txt>
          </Touch>
          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('more')}
            disabled={!code}
            onPress={() => share()}
            style={[styles.moreBtn, !code && styles.disabled]}
          >
            <ShareNetwork size={20} color={colors.ink} />
          </Touch>
        </View>

        {/* Ready to use */}
        <SectionTitle>{t('referReadyTitle')}</SectionTitle>
        {state.vouchers.length === 0 ? (
          <View style={styles.readyEmpty}>
            <View style={styles.readyIcon}>
              <Ticket size={20} color={colors.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt font="bodyBold" size={13.5}>
                {t('referReadyEmptyTitle')}
              </Txt>
              <Txt size={12} lineHeight={17} color={colors.textMuted} style={{ marginTop: 2 }}>
                {t('referReadyEmptyBody')}
              </Txt>
            </View>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {state.vouchers.map((v) => (
              <Touch
                key={v.id}
                accessibilityRole="button"
                accessibilityLabel={t('referVoucherOff', { pct: v.discountPercentage })}
                onPress={() => router.push('/category/homestay' as never)}
                style={styles.voucherCard}
              >
                <View style={styles.voucherIcon}>
                  <Ticket size={24} color={colors.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt font="displayBold" size={16} color={colors.ink}>
                    {t('referVoucherOff', { pct: v.discountPercentage })}
                  </Txt>
                  <Txt size={12.5} color={colors.textMuted} style={{ marginTop: 2 }}>
                    {t('referVoucherUnlocked', { n: v.tier })}
                  </Txt>
                </View>
                <View style={styles.voucherPill}>
                  <Txt font="bodyBold" size={11} color={colors.green}>
                    {t('referVoucherReady')}
                  </Txt>
                </View>
              </Touch>
            ))}
            <Txt size={12} lineHeight={17} color={colors.textMuted}>
              {t('referVoucherHint')}
            </Txt>
          </View>
        )}

        {code ? <InviteHostCard code={code} /> : null}

        {/* Tiers */}
        <SectionTitle>{t('referTiersTitle')}</SectionTitle>
        <View style={{ gap: 12 }}>
          {REFERRAL_TIERS.map((item) => (
            <TierCard
              key={item.id}
              tier={item}
              current={item.id === tier.id}
              reached={joined >= item.min}
              hereLabel={t('referYouAreHere')}
            />
          ))}
        </View>

        {/* How it works */}
        <SectionTitle>{t('referHowTitle')}</SectionTitle>
        <Card style={styles.steps}>
          {steps.map((step, i) => (
            <View key={step} style={styles.step}>
              <View style={styles.stepNum}>
                <Txt font="bodyBold" size={11.5} color={colors.green}>
                  {i + 1}
                </Txt>
              </View>
              <Txt size={13.5} lineHeight={19} style={{ flex: 1 }}>
                {step}
              </Txt>
            </View>
          ))}
        </Card>

        {/* Fine print */}
        <View style={styles.fine}>
          <Txt font="bodyBold" size={13.5}>
            {t('referFineTitle')}
          </Txt>
          <Txt size={12} lineHeight={18} color={colors.textBody} style={{ marginTop: 6 }}>
            {t('referFineBody')}
          </Txt>
        </View>
      </ScrollView>
    </Screen>
  );
}

function TierCard({
  tier,
  current,
  reached,
  hereLabel,
}: {
  tier: ReferralTier;
  current: boolean;
  reached: boolean;
  hereLabel: string;
}) {
  return (
    <View
      style={[
        styles.tier,
        current && { backgroundColor: tier.tint, borderColor: `${tier.accent}55` },
      ]}
    >
      <View style={styles.tierHead}>
        {/* Reached: a filled medal in the tier's colour. Not yet: a quiet locked disc. */}
        <View
          style={[
            styles.tierIcon,
            reached
              ? { backgroundColor: tier.accent, borderColor: `${tier.accent}33` }
              : { backgroundColor: colors.mist, borderColor: colors.border },
          ]}
        >
          {reached ? (
            <Medal size={18} color="#FFFFFF" weight="fill" />
          ) : (
            <Lock size={15} color={colors.textFaint} weight="bold" />
          )}
        </View>
        <View style={styles.tierHeadContent}>
          <View style={styles.tierTitleRow}>
            <Txt
              font="displayBold"
              size={16}
              color={reached ? colors.ink : colors.textBody}
              numberOfLines={1}
            >
              {tier.name}
            </Txt>
            {current ? (
              <View style={[styles.herePill, { backgroundColor: tier.accent }]}>
                <Txt font="bodyBold" size={10.5} color="#FFFFFF" numberOfLines={1}>
                  {hereLabel}
                </Txt>
              </View>
            ) : null}
          </View>
        </View>

        <Txt size={12} color={colors.textMuted} style={styles.tierRange}>
          {tier.range}
        </Txt>
      </View>

      <View style={[styles.perFriend, { borderColor: `${tier.accent}88` }]}>
        <Gift size={16} color={tier.accent} />
        <Txt font="bodySemi" size={13} style={{ flex: 1 }}>
          {tier.perFriend}
        </Txt>
      </View>

      <View style={{ marginTop: 10, gap: 5 }}>
        {tier.perks.map((perk) => (
          <View key={perk} style={styles.perk}>
            <View style={[styles.dot, { backgroundColor: tier.accent }]} />
            <Txt size={12.5} lineHeight={18} color={colors.textBody} style={{ flex: 1 }}>
              {perk}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Txt font="bodyBold" size={12.5} color={colors.textBody} style={styles.sectionTitle}>
      {children}
    </Txt>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 48 },
  inlineBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },

  hero: { backgroundColor: colors.ink, borderRadius: radius.panel, padding: 18 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroBadge: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeBox: {
    marginTop: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: radius.card,
    paddingHorizontal: 16,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.onDarkFillStrong,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: touch,
  },
  signInBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.onDarkFillStrong,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: touch,
    justifyContent: 'center',
  },

  shareRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  waBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: WHATSAPP,
    borderRadius: radius.pill,
    paddingVertical: 15,
  },
  moreBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },

  sectionTitle: { marginTop: 22, marginBottom: 8, marginLeft: 2 },

  readyEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FDF8EC',
    borderWidth: 1,
    borderColor: '#F1E4C3',
    borderRadius: radius.card,
    padding: 14,
  },
  readyIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voucherCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FDF8EC',
    borderWidth: 1,
    borderColor: '#F1E4C3',
    borderRadius: radius.card,
    padding: 14,
  },
  voucherIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voucherPill: {
    backgroundColor: '#E5F4ED',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },

  tier: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: 16,
  },
  tierHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tierHeadContent: { flex: 1, minWidth: 0, justifyContent: 'center' },
  tierTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, rowGap: 4 },
  tierRange: { flexShrink: 0 },
  tierIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  herePill: {
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    flexShrink: 0,
  },
  perFriend: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  perk: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 7 },

  steps: { paddingHorizontal: 14, paddingVertical: 6 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },

  fine: { marginTop: 22, backgroundColor: colors.mist, borderRadius: radius.card, padding: 16 },
});
