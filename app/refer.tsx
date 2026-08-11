import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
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
import { REFERRALS } from '@/data/content';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

/** 15 · REFER & EARN */
export default function ReferScreen() {
  const { t } = useI18n();
  const { state } = useStore();
  const [copied, setCopied] = useState(false);

  const code = `${state.user.name.split(' ')[0].toUpperCase()}-1D`;
  const inviteText = `Join me on 1 Darjeeling — direct bookings with local homestays, jeeps and guides. Use my code ${code} and we both get +3 months of pass free.`;

  const copy = async () => {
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

        <View style={styles.shareRow}>
          {[
            { key: 'wa', label: 'WhatsApp', action: () => share('whatsapp') },
            { key: 'ig', label: 'Instagram', action: () => share() },
            { key: 'more', label: t('more'), action: () => share() },
          ].map((s) => (
            <Touch
              key={s.key}
              accessibilityRole="button"
              onPress={s.action}
              style={styles.shareBtn}
            >
              <Txt font="bodySemi" size={12} color={colors.cream} center>
                {s.label}
              </Txt>
            </Touch>
          ))}
        </View>

        <View style={styles.list}>
          <Slab size={10}>
            {t('yourReferrals')} · {state.referrals} {t('joinedCount')}
          </Slab>
          {REFERRALS.map((r) => (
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
          {t('referProviderNote')}{' '}
          <Txt font="bodyBold" size={11.5} color={colors.lime}>
            {t('referProviderBold')}
          </Txt>{' '}
          {t('referProviderPost')}
        </Txt>
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton
          label={`${t('inviteWhatsApp')} →`}
          background={colors.lime}
          color={colors.limeInk}
          onPress={() => share('whatsapp')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
