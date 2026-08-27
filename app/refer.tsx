import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Platform, ScrollView, Share, StyleSheet, View } from 'react-native';

import {
  Badge,
  Monogram,
  PrimaryButton,
  Screen,
  ScreenHeader,
  Slab,
  Tag,
  Touch,
  Txt,
} from '@/components';
import { isApiEnabled } from '@/api/client';
import { getReferrals } from '@/api/endpoints';
import { REFERRALS } from '@/data/content';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

/** 15 · REFER & EARN */
export default function ReferScreen() {
  const { t } = useI18n();
  const { state } = useStore();
  const [copied, setCopied] = useState(false);

  /**
   * The code and the count both come from the server now.
   *
   * They used to be invented here: the code was `${firstName}-1D`, which two users named Asha
   * share and which matched nothing server-side because referrals did not exist as a concept;
   * the count came from client state that was always 0 against a backend; and the list below
   * rendered two fictional people, one badged "+3 MO ✓" for a reward nobody had been paid.
   */
  const live = isApiEnabled();
  const [remote, setRemote] = useState<{ code: string; joined: number; rewardDays: number } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    setFailed(false);
    getReferrals()
      .then((r) => {
        if (!cancelled) setRemote({ code: r.code, joined: r.joined, rewardDays: r.reward_days });
      })
      // A failed fetch hides the code rather than showing one that would not work — which is
      // exactly what happens against a server that predates the referrals endpoint.
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [live]);

  const code = live ? remote?.code ?? '' : `${state.user.name.split(' ')[0].toUpperCase()}-1D`;
  const joined = live ? remote?.joined ?? 0 : state.referrals;
  const months = Math.round((live ? remote?.rewardDays ?? 90 : 90) / 30);
  const inviteText = `Join me on 1 Darjeeling — direct bookings with local homestays, jeeps and guides. Use my code ${code} and we both get +${months} months of pass free.`;

  const copy = async () => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const share = async (channel?: 'whatsapp') => {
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
      Alert.alert('Share', inviteText);
    }
  };

  return (
    <Screen tone="green">
      <ScreenHeader tone="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Tag label={t('referTag')} />

        <Txt font="displayBlack" size={30} lineHeight={33} color={colors.cream} style={styles.title}>
          {t('referTitle')}
        </Txt>
        <Txt size={13} lineHeight={20} color={colors.textOnDarkMuted} style={{ marginTop: 8 }}>
          {t('referBodyPre')}{' '}
          <Txt font="bodyBold" size={13} color={colors.lime}>
            {t('referBodyBold')}
          </Txt>{' '}
          {t('referBodyPost')}
        </Txt>

        {code ? (
          <View style={styles.codeBox}>
            <View style={{ flex: 1 }}>
              <Slab size={10} color={colors.sage} letterSpacing={1.2}>
                {t('yourCode')}
              </Slab>
              <Txt
                font="displayBlack"
                size={24}
                color={colors.lime}
                letterSpacing={1}
                style={{ marginTop: 2 }}
              >
                {code}
              </Txt>
            </View>
            <Touch accessibilityRole="button" onPress={copy} style={styles.copyBtn}>
              <Txt font="bodyBold" size={12.5} color={colors.limeInk}>
                {copied ? t('copied') : t('copy')}
              </Txt>
            </Touch>
          </View>
        ) : (
          /* No code means the server has not issued one — an older backend, or a failed fetch.
             Saying so beats an empty box next to a Share button that would send "use my code ".*/
          <View style={styles.codeBox}>
            <Txt size={12.5} color={colors.textOnDarkMuted} style={{ flex: 1 }}>
              {failed ? t('referUnavailable') : t('referLoading')}
            </Txt>
          </View>
        )}

        <View style={styles.shareRow}>
          {[
            { key: 'wa', label: 'WhatsApp', action: () => share('whatsapp') },
            { key: 'ig', label: 'Instagram', action: () => share() },
            { key: 'more', label: t('more'), action: () => share() },
          ].map((s) => (
            <Touch
              key={s.key}
              accessibilityRole="button"
              // Sharing without a code would send "use my code " with a hole in it. Every share
              // path is gated on having one, not just the box that displays it.
              disabled={!code}
              onPress={s.action}
              style={[styles.shareBtn, code ? null : styles.shareBtnDisabled]}
            >
              <Txt font="bodySemi" size={12} color={colors.cream} center>
                {s.label}
              </Txt>
            </Touch>
          ))}
        </View>

        <View style={styles.list}>
          <Slab size={10}>
            {t('yourReferrals')} · {joined} {t('joinedCount')}
          </Slab>
          {/* Who joined is not something the server exposes, and inventing two names to fill the
              space is what this screen used to do. The count above is the honest version. */}
          {(live ? [] : REFERRALS).map((r) => (
            <View key={r.id} style={styles.listRow}>
              <Monogram
                letter={r.monogram}
                size={32}
                corner={12}
                fontSize={12}
                background={r.color}
                color="#FFFFFF"
              />
              <Txt font="bodySemi" size={12.5} style={{ flex: 1 }}>
                {r.name}
              </Txt>
              {r.status === 'rewarded' ? (
                <Badge label="+3 MO ✓" />
              ) : (
                <Badge
                  label="SIGNED UP ⏳"
                  background={colors.orangeSoft}
                  color={colors.orangeInk}
                />
              )}
            </View>
          ))}
        </View>

        <Txt size={11.5} lineHeight={17} color={colors.textOnDarkFaint} style={{ marginTop: 12 }}>
          {t('referProviderNote')}
        </Txt>
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton
          label={`${t('inviteWhatsApp')} →`}
          background={colors.lime}
          color={colors.limeInk}
          disabled={!code}
          onPress={() => share('whatsapp')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  shareBtnDisabled: { opacity: 0.4 },
  content: { paddingHorizontal: 26, paddingTop: 16, paddingBottom: 16 },
  title: { marginTop: 12, letterSpacing: -0.6 },
  codeBox: {
    marginTop: 18,
    backgroundColor: 'rgba(244,241,231,0.1)',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(198,232,107,0.5)',
    borderRadius: radius.cardSm,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  copyBtn: {
    backgroundColor: colors.lime,
    borderRadius: radius.chip,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  shareRow: { flexDirection: 'row', gap: 9, marginTop: 12 },
  shareBtn: {
    flex: 1,
    backgroundColor: colors.onDarkFillStrong,
    borderRadius: radius.tile,
    paddingVertical: 11,
  },
  list: {
    marginTop: 18,
    backgroundColor: colors.bg,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  footer: { paddingHorizontal: 26, paddingBottom: 30, paddingTop: 8 },
});
