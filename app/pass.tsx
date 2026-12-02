import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, HandHeart } from 'phosphor-react-native';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { PassOffer, PriceBreakup, PrimaryButton, Screen, ScreenHeader, Touch, Txt } from '@/components';
import { rupees, usePassPrice } from '@/lib/prices';
import { openLegal } from '@/lib/legal';
import { useI18n } from '@/i18n';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';
import { useNavClearance } from '@/components/useNavClearance';
import { formMax, radius, touch } from '@/theme';

/**
 * 08 · TOURIST PASS — the website's /support "invitation": what the pass costs and what it does,
 * the price lines, "Take the pass", and the way out to pay ₹1 per booking instead.
 */
export default function PassScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const navClear = useNavClearance();
  const router = useRouter();
  const { t } = useI18n();
  const { state, buyPass, usingApi } = useStore();
  // Where to send the guest once the pass is theirs. Set when a screen bounced them here
  // because the server refused an action for want of the fee.
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const price = usePassPrice(state.user.supportExpiresAt);
  const firstPass = !state.user.supportExpiresAt;

  const leave = () => {
    if (next) router.replace(next as never);
    else if (router.canGoBack()) router.back();
    else router.replace('/(tourist)/home');
  };

  // Nothing to buy for someone exempt (an admin, or a host whose registration settled) or whose
  // pass is active, bought or from a referral (website: no purchase while active).
  const exempt =
    state.user.role === 'admin' || (state.user.role === 'provider' && state.user.providerPaid);
  const owned = state.passLifetime || exempt || state.hasPass;

  const onBuy = async () => {
    setError(null);
    // Buying is a real payment against the backend, so it can fail — and until it settles the
    // server refuses bookings. Staying on this screen with the reason beats returning to a
    // booking that will be rejected again.
    if (usingApi && !state.signedIn) {
      // Come back to this screen after signing in, still carrying wherever the guest was headed.
      const back = next ? `/pass?next=${encodeURIComponent(next as string)}` : '/pass';
      router.push(`/(onboarding)/login?next=${encodeURIComponent(back)}`);
      return;
    }
    setBusy(true);
    try {
      await buyPass();
      leave();
    } catch (err) {
      // Dismissing the checkout sheet is a decision, not a fault — say nothing.
      if (!(err instanceof PaymentCancelled)) setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: navClear + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.panel} testID="support-screen">
          <View style={styles.icon}>
            <HandHeart size={26} color={c.onR} weight="bold" />
          </View>
          <Txt font="bodyBold" size={11.5} color={c.r} letterSpacing={1.6} center style={{ marginTop: 16 }}>
            {t('passEyebrow').toUpperCase()}
          </Txt>
          <Txt font="displayBlack" size={26} lineHeight={31} color={c.inkStrong} center style={{ marginTop: 4, letterSpacing: -0.5 }}>
            {t('passInviteTitle')}
          </Txt>

          {/* The price is for someone deciding; a pass holder (the website never shows them this
              page) sees only that their pass is active. */}
          {owned ? (
            <Txt font="bodySemi" size={14} lineHeight={20} color={c.inkStrong} style={{ marginTop: 20 }}>
              {t('passAmountLine')}
            </Txt>
          ) : (
            <>
              <PassOffer renewing={!firstPass} style={styles.offer} />
              <Txt size={12} lineHeight={17} color={c.ink7} style={{ marginTop: 14 }}>
                {t('passInviteBody')}
              </Txt>
              <PriceBreakup
                breakup={price}
                label={firstPass ? t('pricePassFirstYear') : t('pricePass')}
                style={{ marginTop: 10 }}
              />
            </>
          )}

          <PrimaryButton
            label={owned ? t('passActiveCta') : busy ? t('passBuying') : t('passTakeCta', { total: rupees(price.total) })}
            haptic="success"
            disabled={owned || busy}
            onPress={onBuy}
            style={{ marginTop: 24 }}
          />
          <View style={styles.reassure}>
            <Check size={11} color={c.ink7} weight="bold" />
            <Txt size={11.5} color={c.ink7}>
              {!owned
                ? t('passReassurance')
                : state.hasPass && state.passUntil && !state.passLifetime
                  ? t('passLimitedBody', { date: state.passUntil })
                  : t('passActiveBody')}
            </Txt>
          </View>

          {error ? (
            <Txt size={13} lineHeight={18} color={c.fail} center style={{ marginTop: 14 }} testID="support-error">
              {error}
            </Txt>
          ) : null}

          {owned ? null : (
            <Touch accessibilityRole="button" onPress={leave} style={{ marginTop: 12, alignSelf: 'center', minHeight: touch, justifyContent: 'center' }} testID="support-skip">
              <Txt size={12.5} color={c.ink7} style={styles.underline}>
                {t('passSkip')}
              </Txt>
            </Touch>
          )}

          <Touch
            accessibilityRole="link"
            onPress={() => void openLegal('privacy', 'Could not open the privacy policy')}
            style={{ marginTop: 10, alignSelf: 'center', minHeight: touch, justifyContent: 'center' }}
          >
            <Txt size={12} color={c.ink7} style={styles.underline}>
              {t('passPrivacy')}
            </Txt>
          </Touch>
        </View>
      </ScrollView>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  offer: { marginTop: 20, padding: 18, borderRadius: radius.card, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
  panel: {
    padding: 24,
    borderRadius: radius.hero,
    backgroundColor: c.soft,
    borderWidth: 1,
    borderColor: c.hairline,
  },
  icon: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: c.r,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reassure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 12 },
  underline: { textDecorationLine: 'underline' },
});
