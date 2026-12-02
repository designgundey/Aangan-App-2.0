import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Icon, Press, useAg } from '@/ag';
import { Body, Screen, ScreenHeader } from '@/components';
import type { ProviderRoleId } from '@/data/content';
import { useI18n, type StringKey } from '@/i18n';
import { readHostLink } from '@/lib/hostQuickFill';
import { setupStepsFor } from '@/lib/setupForm';
import { setPendingInvite } from '@/provider/pendingInvite';
import { HelpWhatsApp, useHostSignupInfo } from '@/provider/form/QuickFill';
import { NextButton, TYPE_ICON, WIZARD_TYPES, WizardFrame } from '@/provider/form/Wizard';
import { useStore } from '@/state/store';

const TYPE_STRINGS: Record<ProviderRoleId, { title: StringKey; sub: StringKey }> = {
  homestay: { title: 'wzTHomestay', sub: 'wzTHomestayS' },
  driver: { title: 'wzTDriver', sub: 'wzTDriverS' },
  guide: { title: 'wzTGuide', sub: 'wzTGuideS' },
  cafe: { title: 'wzTCafe', sub: 'wzTCafeS' },
  shop: { title: 'wzTShop', sub: 'wzTShopS' },
};

/**
 * Host sign-up, step 1: what do you want to list? The website's wizard TypeStep
 * (frontend/src/components/provider/onboard/wizard/HostWizard.tsx): the step bar, the question,
 * the free band, the business-type tiles two to a row (an odd last one across), then Next beside
 * Support. The other questions are on /provider/setup.
 */
export default function ProviderJoin() {
  const router = useRouter();
  const { t } = useI18n();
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

  const steps = setupStepsFor(role);
  // An odd last tile spans the row, as on the website (.ag-onboard-tile:last-child:nth-child(odd)).
  const rows: ProviderRoleId[][] = [];
  for (let i = 0; i < WIZARD_TYPES.length; i += 2) rows.push(WIZARD_TYPES.slice(i, i + 2));

  return (
    <Screen>
      <ScreenHeader />
      <Body contentContainerStyle={styles.page}>
        <WizardFrame
          total={steps.length}
          at={0}
          title={t('wzWhat')}
          testID="wz-step-type"
          sub={
            <AgText variant="small">
              {t('wzOneList')}
              {'\n'}
              <AgText variant="small" testID="wz-free-band">
                {role === 'shop' ? t('wzFreeShop') : t('wzFreeBand', { count: grace_bookings })}
              </AgText>
            </AgText>
          }
          cta={
            <>
              <NextButton label={t('wzNext')} onPress={next} testID="wz-next" />
              <HelpWhatsApp type={role} name={state.user.name} phone={state.user.phone} />
            </>
          }
        >
          <View style={styles.tiles} accessibilityRole="radiogroup" accessibilityLabel={t('wzWhat')}>
            {rows.map((row) => (
              <View key={row.join()} style={styles.tileRow}>
                {row.map((ty) => {
                  const on = role === ty;
                  const wide = row.length === 1;
                  const s = TYPE_STRINGS[ty];
                  return (
                    <Press
                      key={ty}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={`${t(s.title)}. ${t(s.sub)}`}
                      onPress={() => setRole(ty)}
                      testID={`wz-type-${ty}`}
                      style={[
                        styles.tile,
                        wide && styles.tileWide,
                        { borderColor: on ? c.r : c.hairline, backgroundColor: on ? c.rTint : c.surface },
                      ]}
                    >
                      {/* A 55% accent ring round the icon (the website's color-mix). */}
                      <View style={[styles.ic, wide && styles.icWide, { borderColor: `${c.r}8C` }]}>
                        <Icon name={TYPE_ICON[ty]} size={28} color={c.r} />
                      </View>
                      <View style={wide ? styles.wideText : null}>
                        <AgText variant="lead">{t(s.title)}</AgText>
                        <AgText variant="small">{t(s.sub)}</AgText>
                      </View>
                      <View style={[styles.radio, wide && styles.radioWide, { borderColor: on ? c.r : c.hairline }]}>
                        {on ? <View style={[styles.radioDot, { backgroundColor: c.r }]} /> : null}
                      </View>
                    </Press>
                  );
                })}
              </View>
            ))}
          </View>
        </WizardFrame>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 8 },
  tiles: { gap: 12 },
  tileRow: { flexDirection: 'row', gap: 12 },
  tile: { flex: 1, minWidth: 0, minHeight: 132, gap: 4, padding: 16, borderRadius: 18, borderWidth: 1 },
  tileWide: { minHeight: 0, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingRight: 52 },
  ic: { width: 52, height: 52, marginBottom: 8, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  icWide: { marginBottom: 0 },
  wideText: { flex: 1, minWidth: 0, gap: 2 },
  radio: { position: 'absolute', top: 16, right: 16, width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioWide: { top: '50%', marginTop: -12 },
  radioDot: { width: 12, height: 12, borderRadius: 6 },
});
