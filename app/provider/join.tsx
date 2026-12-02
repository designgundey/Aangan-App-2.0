import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { Card, PrimaryButton, Screen, ScreenHeader, Tag, Touch, Txt } from '@/components';
import { PROVIDER_ROLES, type ProviderRoleId } from '@/data/content';
import { useI18n, type StringKey } from '@/i18n';
import { useStore } from '@/state/store';
import { radius } from '@/theme';
import { readHostLink } from '@/lib/hostQuickFill';
import { setPendingInvite } from '@/provider/pendingInvite';
import { HelpWhatsApp, useHostSignupInfo } from '@/provider/form/QuickFill';

const ROLE_STRINGS: Record<ProviderRoleId, { title: StringKey; meta: StringKey }> = {
  homestay: { title: 'roleHomestay', meta: 'roleHomestayMeta' },
  driver: { title: 'roleDriver', meta: 'roleDriverMeta' },
  guide: { title: 'roleGuide', meta: 'roleGuideMeta' },
  cafe: { title: 'roleCafe', meta: 'roleCafeMeta' },
  shop: { title: 'roleShop', meta: 'roleShopMeta' },
};

/** P1 · JOIN AS A PROVIDER — PICK YOUR BUSINESS */
export default function ProviderJoin() {
  const router = useRouter();
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { state, setProvider } = useStore();
  // A shortcut link from a poster or a field agent: /provider/join?type=homestay&ref=CODE.
  const params = useLocalSearchParams<{ type?: string; ref?: string }>();
  const link = readHostLink(params);
  const [role, setRole] = useState<ProviderRoleId>(link.type ?? state.provider?.role ?? 'homestay');
  const { grace_bookings } = useHostSignupInfo();
  useEffect(() => {
    if (link.ref) setPendingInvite(link.ref);
  }, [link.ref]);

  const next = () => {
    setProvider({
      role,
      // Examples belong in field placeholders, never in a new provider's saved draft.
      businessName: state.provider?.businessName ?? '',
      // Left empty rather than pre-filled: a made-up UPI id would pass the setup check and send
      // someone else's payouts there, and a made-up street is a wrong address nobody asked for.
      location: state.provider?.location ?? '',
      upi: state.provider?.upi ?? '',
      planActive: state.provider?.planActive ?? false,
    });
    router.push('/provider/setup');
  };

  return (
    <Screen>
      <ScreenHeader />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Tag label={t('freeChip', { count: grace_bookings })} />
        <Txt font="displayBlack" size={27} lineHeight={30} style={styles.title}>
          {t('providerTitle')}
        </Txt>
        <Txt size={13} color={c.inkMuted} style={{ marginTop: 6 }}>
          {t('providerSubtitle')}
        </Txt>

        <View style={styles.list}>
          {PROVIDER_ROLES.map((r) => {
            const on = role === r.id;
            const s = ROLE_STRINGS[r.id];
            return (
              <Touch
                key={r.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={t(s.title)}
                onPress={() => setRole(r.id)}
              >
                <Card style={[styles.option, on && styles.optionOn]}>
                  <Txt size={23}>{r.emoji}</Txt>
                  <View style={{ flex: 1 }}>
                    <Txt font="bodyBold" size={15} color={on ? c.onR : c.inkStrong}>
                      {t(s.title)}
                    </Txt>
                    <Txt size={11.5} color={on ? 'rgba(255,255,255,0.78)' /* soft white on the accent */ : c.inkFaint}>
                      {t(s.meta)}
                    </Txt>
                  </View>
                  {on ? (
                    <View style={styles.check}>
                      <Txt font="bodyBold" size={12} color={c.rPress}>
                        ✓
                      </Txt>
                    </View>
                  ) : null}
                </Card>
              </Touch>
            );
          })}
        </View>
        <HelpWhatsApp type={role} name={state.user.name} phone={state.user.phone} />
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton label={`${t('continue')} →`} onPress={next} />
      </View>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 16 },
  title: { marginTop: 12, letterSpacing: -0.6 },
  list: { marginTop: 16, gap: 10 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderRadius: radius.cardSm,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  optionOn: { backgroundColor: c.r, borderColor: c.r },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: c.rTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { paddingHorizontal: 24, paddingBottom: 130, paddingTop: 8 },
});
