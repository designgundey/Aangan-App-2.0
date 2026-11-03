import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PassCard, PriceBreakup, PrimaryButton, Screen, ScreenHeader, Tag, Txt } from '@/components';
import { rupees, usePassPrice, PASS_USUAL_BASE } from '@/lib/prices';
import { useI18n } from '@/i18n';
import { PaymentCancelled } from '@/payments/razorpay';
import { useStore } from '@/state/store';
import { useNavClearance } from '@/components/useNavClearance';
import { colors, formMax, radius } from '@/theme';

/** 08 · TOURIST PASS — ₹12 A YEAR + GST AND PLATFORM FEE */
export default function PassScreen() {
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

  const perks = [t('passPerk1'), t('passPerk2'), t('passPerk3'), t('passPerk4')];

  const leave = () => {
    if (next) router.replace(next as never);
    else if (router.canGoBack()) router.back();
    else router.replace('/(tourist)/home');
  };

  // Nothing to buy for someone who already has it for life, or who is exempt (an admin, or a
  // host whose ₹1 registration settled). Free time from a referral is not the same thing: that
  // guest can still buy the lifetime pass, so the button stays live for them.
  const exempt =
    state.user.role === 'admin' || (state.user.role === 'provider' && state.user.providerPaid);
  const owned = state.passLifetime || exempt;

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
    <Screen tone="ink">
      <ScreenHeader tone="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Tag label={t('passTag')} />

        <Txt
          font="displayBlack"
          size={34}
          lineHeight={37}
          color={colors.cream}
          style={styles.title}
        >
          {t('passTitlePre')}{' '}
          <Txt font="displayBlack" size={34} color={colors.lime}>
            {t('passTitlePrice')}
          </Txt>
        </Txt>

        <View style={{ marginTop: 22 }}>
          <PassCard
            status={state.passLifetime || exempt ? 'lifetime' : state.hasPass ? 'limited' : 'inactive'}
            name={state.user.name}
            memberId={state.user.id}
            until={state.passUntil}
          />
        </View>

        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Txt font="displayBold" size={15} color={colors.cream}>
              {t('passName')}
            </Txt>
            <Txt font="displayBlack" size={26} color={colors.lime}>
              {t('passPrice')}
              <Txt font="bodySemi" size={12} color={colors.textOnDarkMuted}>
                {' '}
                {t('passPriceUnit')}
              </Txt>
            </Txt>
          </View>

          <View style={styles.perks}>
            {perks.map((p) => (
              <Txt key={p} size={13} color={colors.textOnDarkSoft}>
                ✓ {p}
              </Txt>
            ))}
          </View>
          <PriceBreakup
            breakup={price}
            label={firstPass ? t('pricePassFirstYear') : t('pricePass')}
            wasBase={firstPass ? PASS_USUAL_BASE : undefined}
            tone="dark"
            style={{ marginTop: 16 }}
          />
        </View>

        <Txt size={11.5} lineHeight={17} color={colors.textOnDarkFaint} style={{ marginTop: 12 }}>
          {t('passFooter')}
        </Txt>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: navClear + 12 }]}>
        {error ? (
          <Txt size={12.5} lineHeight={18} color={colors.orange} center style={{ marginBottom: 10 }}>
            {error}
          </Txt>
        ) : null}
        <PrimaryButton
          label={owned ? t('passActiveCta') : busy ? t('passBuying') : t('passCta', { total: rupees(price.total) })}
          haptic="success"
          disabled={owned || busy}
          onPress={onBuy}
        />
        <Txt size={12} color={colors.textOnDarkFaint} center style={{ marginTop: 10 }}>
          {state.passLifetime
            ? t('passLifetimeFooter')
            : state.hasPass && state.passUntil
              ? t('passLimitedTitle', { date: state.passUntil })
              : t('passBrowseFree')}
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 26,
    paddingTop: 20,
    paddingBottom: 16,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
  title: { marginTop: 14, letterSpacing: -0.7 },
  card: {
    marginTop: 22,
    backgroundColor: colors.greenDeep,
    borderWidth: 1,
    borderColor: colors.limeGlow,
    borderRadius: radius.hero,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  perks: { gap: 9, marginTop: 14 },
  footer: {
    paddingHorizontal: 26,
    paddingBottom: 34,
    paddingTop: 8,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
});
