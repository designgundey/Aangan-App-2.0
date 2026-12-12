import { Redirect, useRouter } from 'expo-router';
import { Check } from 'phosphor-react-native/src/icons/Check';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Box, Button, Chip, Chips, FieldError, PageHead, TextField, useAg } from '@/ag';
import { getAppStatus, payDonation, PaymentUnconfirmed } from '@/api/endpoints';
import { Body, Screen, ScreenHeader } from '@/components';
import { PageFoot } from '@/components/pages/PageFoot';
import { useI18n } from '@/i18n';
import {
  DONATION_DEFAULT_PAISE,
  DONATION_PRESETS_PAISE,
  donationPaise,
  donationRupees,
  isValidDonation,
} from '@/lib/donation';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';

const HOME = '/(tourist)/home';

/**
 * Support aangan: the website's /donate (pages/Donate.tsx). Preset amounts or the giver's own
 * (₹10 to ₹1,00,000), one payment through the app's Razorpay checkout on the `donation` flow, then
 * the thank-you. Signed-in only, as on the website, so the payment is attributable. While the
 * server's `donations` switch is off (GET /app/status, the legal pause) it goes home, as the
 * website's DonateRoute does.
 */
export default function DonateScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { c } = useAg();
  const { state, usingApi } = useStore();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [selected, setSelected] = useState<number | null>(DONATION_DEFAULT_PAISE);
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [thanks, setThanks] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getAppStatus(controller.signal)
      .then((s) => setEnabled(s.donations === true))
      // The website's fallback when the status cannot be read: paused features stay hidden.
      .catch(() => { if (!controller.signal.aborted) setEnabled(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (enabled === false) router.replace(HOME);
  }, [enabled, router]);

  const amount = donationPaise(selected, custom);
  const valid = isValidDonation(amount);

  if (usingApi && state.sessionChecked && !state.signedIn) {
    return <Redirect href={`/(onboarding)/login?next=${encodeURIComponent('/donate')}` as never} />;
  }

  const donate = async () => {
    if (!isValidDonation(amount)) {
      setErr(t('pgDonateInvalid'));
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const paid = await payDonation(state.user.id, amount, { name: state.user.name, contact: state.user.phone });
      // The figure is the server's order, never the local state.
      setThanks(paid);
    } catch (e) {
      if (e instanceof PaymentCancelled) return;
      if (e instanceof PaymentUnconfirmed) setErr(t('pgDonateUnconfirmed'));
      else setErr((e as Error)?.message || t('pgDonateError'));
    } finally {
      setBusy(false);
    }
  };

  if (thanks !== null) {
    return (
      <Screen>
        <ScreenHeader />
        <Body contentContainerStyle={styles.done} testID="donate-thanks">
          <View style={[styles.big, { backgroundColor: c.okBg }]}>
            <Check size={40} weight="bold" color={c.ok} />
          </View>
          <AgText style={[styles.thanks, { color: c.ink7 }]} accessibilityRole="header">
            {t('pgDonateThanks', { amount: donationRupees(thanks) })}
          </AgText>
          <Button variant="primary" go block label={t('pgDonateBack')} onPress={() => router.replace(HOME)} testID="donate-done" />
        </Body>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={0} contentContainerStyle={{ gap: 16, paddingTop: 8 }} testID="donate-screen">
        <PageHead eyebrow={t('pgDonateEyebrow')} title={t('pgDonateTitle')} />
        <AgText variant="body">{t('pgDonateLead')}</AgText>

        <Box>
          <AgText variant="eyebrow">{t('pgDonateChoose')}</AgText>
          <Chips>
            {DONATION_PRESETS_PAISE.map((p) => (
              <Chip key={p} label={`₹${donationRupees(p)}`} on={custom.trim() === '' && selected === p}
                onPress={() => { setSelected(p); setCustom(''); setErr(''); }} testID={`donate-preset-${p}`} />
            ))}
          </Chips>
          <TextField label={t('pgDonateCustom')} value={custom} onChangeText={(v) => { setCustom(v); setErr(''); }}
            keyboardType="decimal-pad" placeholder="₹ 500" testID="donate-custom" />
        </Box>

        <View style={{ gap: 8 }}>
          <Button variant="primary" go block disabled={busy || !valid || enabled !== true} onPress={() => void donate()}
            label={busy ? t('pgLoading') : t('pgDonateCta', { amount: valid ? donationRupees(amount) : '' })} testID="donate-pay" />
          <AgText variant="small" style={{ fontSize: 12, textAlign: 'center' }}>{t('pgDonateNote')}</AgText>
        </View>

        {err ? <View style={{ alignItems: 'center' }}><FieldError testID="donate-error">{err}</FieldError></View> : null}

        <Button variant="text" label={t('pgDonateBack')} style={{ alignSelf: 'center' }}
          onPress={() => (router.canGoBack() ? router.back() : router.replace(HOME))} testID="donate-back" />

        <PageFoot />
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  done: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 20, paddingTop: 40 },
  big: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  thanks: { fontFamily: 'NotoSans_500Medium', fontSize: 28, lineHeight: 34, textAlign: 'center' },
});
