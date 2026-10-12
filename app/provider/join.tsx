import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Card, PrimaryButton, Screen, ScreenHeader, Tag, Touch, Txt } from '@/components';
import { PROVIDER_ROLES, type ProviderRoleId } from '@/data/content';
import { useI18n, type StringKey } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

const ROLE_STRINGS: Record<ProviderRoleId, { title: StringKey; meta: StringKey }> = {
  homestay: { title: 'roleHomestay', meta: 'roleHomestayMeta' },
  driver: { title: 'roleDriver', meta: 'roleDriverMeta' },
  cafe: { title: 'roleCafe', meta: 'roleCafeMeta' },
  shop: { title: 'roleShop', meta: 'roleShopMeta' },
};

/** P1 · JOIN AS A PROVIDER — PICK YOUR BUSINESS */
export default function ProviderJoin() {
  const router = useRouter();
  const { t } = useI18n();
  const { state, setProvider } = useStore();
  const [role, setRole] = useState<ProviderRoleId>(state.provider?.role ?? 'homestay');

  const next = () => {
    setProvider({
      role,
      // Start with the real account name, never a fabricated demo business name.
      businessName: state.provider?.businessName ?? state.user.name.trim(),
      location: state.provider?.location ?? 'Lebong Cart Rd, Darjeeling',
      upi: state.provider?.upi ?? 'norbu@oksbi',
      planActive: state.provider?.planActive ?? false,
    });
    router.push('/provider/setup');
  };

  return (
    <Screen>
      <ScreenHeader />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Tag label={t('providerTag')} />
        <Txt font="displayBlack" size={27} lineHeight={30} style={styles.title}>
          {t('providerTitle')}
        </Txt>
        <Txt size={13} color={colors.textMuted} style={{ marginTop: 6 }}>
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
                    <Txt font="bodyBold" size={15} color={on ? colors.cream : colors.text}>
                      {t(s.title)}
                    </Txt>
                    <Txt size={11.5} color={on ? colors.textOnDarkMuted : colors.textFaint}>
                      {t(s.meta)}
                    </Txt>
                  </View>
                  {on ? (
                    <View style={styles.check}>
                      <Txt font="bodyBold" size={12} color={colors.limeInk}>
                        ✓
                      </Txt>
                    </View>
                  ) : null}
                </Card>
              </Touch>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton label={`${t('continue')} →`} onPress={next} />
      </View>
    </Screen>
  );
}

function defaultName(role: ProviderRoleId | 'guide'): string {
  switch (role) {
    case 'homestay':
      return "Norbu's Heritage Homestay";
    case 'driver':
      return 'Suraj Rai · Bolero';
    case 'cafe':
      return 'Himalayan Java, Chowrasta';
    case 'shop':
      return 'Tenzing Handlooms';
    case 'guide':
      return 'Dawa · Nature walks';
  }
}

const styles = StyleSheet.create({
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
  optionOn: { backgroundColor: colors.green, borderColor: colors.green },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { paddingHorizontal: 24, paddingBottom: 30, paddingTop: 8 },
});
