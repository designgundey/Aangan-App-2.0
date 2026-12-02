import { Browser, House, MapTrifold, Storefront } from 'phosphor-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { PriceBreakup, PrimaryButton, Touch, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { isFreeHostType, isSmallHostType, rupees, useHostPlanPrice } from '@/lib/prices';
import { radius } from '@/theme';

export type StartMode = 'later' | 'now';

/** Which pricing card a business type sees: homestays and drivers, shops and restaurants, guides. */
export function planCardKind(type?: string | null): 'Full' | 'Small' | 'Guide' {
  if (type === 'guide') return 'Guide';
  return isSmallHostType(type) || isFreeHostType(type) ? 'Small' : 'Full';
}

/**
 * The host pricing card (pricing cards, 2026-11-08): ₹499 a year for homestays, drivers and guides,
 * ₹99 for cafes, billed once a year per listing. The host picks Pay later (go live free, pay after
 * the first bookings) or Pay now; the GST shows under Pay now before anything is charged. The Pay
 * now button carries no price (owner, 2026-11-25): the price is on the card above it.
 */
export function HostPlanOffer({ type, mode, onMode, graceBookings, onStart, busy }: {
  type?: string | null;
  mode: StartMode;
  onMode: (mode: StartMode) => void;
  graceBookings: number;
  onStart: () => void;
  busy: boolean;
}) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const plan = useHostPlanPrice(type);
  const kind = planCardKind(type);
  const price = rupees(plan.base);
  const Icon = kind === 'Full' ? House : kind === 'Guide' ? MapTrifold : Storefront;

  const option = (value: StartMode, title: string, body: string) => {
    const on = mode === value;
    return (
      <Touch
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        accessibilityLabel={`${title}. ${body}`}
        onPress={() => onMode(value)}
        style={[styles.option, on && styles.optionOn]}
        testID={value === 'later' ? 'plan-later' : 'plan-now'}
      >
        <View style={[styles.dot, on && styles.dotOn]}>{on ? <View style={styles.dotInner} /> : null}</View>
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={15.5} color={c.inkStrong}>
            {title}
          </Txt>
          <Txt size={13.5} lineHeight={19} color={c.ink7} style={{ marginTop: 2 }}>
            {body}
          </Txt>
        </View>
      </Touch>
    );
  };

  return (
    <View style={styles.card} testID="host-plan-offer">
      <View style={styles.head}>
        <View style={styles.icon}>
          <Icon size={20} color={c.onR} weight="bold" />
        </View>
        <Txt font="displayBold" size={16} color={c.inkStrong} style={{ flex: 1 }}>
          {t(`planCardEyebrow${kind}`)}
        </Txt>
      </View>
      <Txt font="displayBlack" size={25} lineHeight={30} color={c.inkStrong} style={{ marginTop: 14, letterSpacing: -0.4 }}>
        {t(`planCardTitle${kind}`)}
      </Txt>
      <View style={styles.priceRow}>
        <Txt font="displayBlack" size={40} lineHeight={46} color={c.r} testID="host-plan-price">
          {price}
        </Txt>
        <Txt size={13} color={c.ink7} style={{ flexShrink: 1 }}>
          {t('planCardPerYear')}
        </Txt>
      </View>
      {kind !== 'Full' ? (
        <Txt size={14} lineHeight={20} color={c.inkStrong} style={{ marginTop: 10 }}>
          {t(`planCardBody${kind}` as 'planCardBodySmall')}
        </Txt>
      ) : null}

      <Txt font="bodyBold" size={11.5} color={c.ink7} letterSpacing={1.4} style={{ marginTop: 18 }}>
        {t('planCardChoose').toUpperCase()}
      </Txt>
      <View style={{ gap: 10, marginTop: 8 }} accessibilityRole="radiogroup">
        {option('later', t('planCardLaterTitle'), t(kind === 'Small' ? 'planCardLaterBodySmall' : 'planCardLaterBody', { price, count: graceBookings }))}
        {option('now', t('planCardNowTitle'), t('planCardNowBody', { price }))}
      </View>
      {mode === 'now' ? (
        <PriceBreakup breakup={plan} label={t('priceHostFirstYear')} style={{ marginTop: 10 }} />
      ) : null}

      <View style={styles.site}>
        <Browser size={22} color={c.rPress} />
        <Txt size={13.5} lineHeight={20} color={c.inkStrong} style={{ flex: 1 }}>
          <Txt font="bodyBold" size={13.5} color={c.inkStrong}>
            {t('planCardSiteLead')}
          </Txt>{' '}
          {t(`planCardSite${kind}`)}
        </Txt>
      </View>

      <PrimaryButton
        label={busy ? t('planJoining') : mode === 'later' ? t(`planCardCtaLater${kind}`) : t('planCardCtaNow')}
        haptic="success"
        disabled={busy}
        onPress={onStart}
        style={{ marginTop: 18 }}
      />
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: {
    backgroundColor: c.surface,
    borderRadius: radius.hero,
    borderWidth: 1,
    borderColor: c.hairline,
    padding: 20,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: c.r, alignItems: 'center', justifyContent: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8, marginTop: 6 },
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.surface,
  },
  optionOn: { borderWidth: 2, borderColor: c.r, backgroundColor: c.soft },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: c.inkFaint, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  dotOn: { borderColor: c.r },
  dotInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.r },
  site: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 16, padding: 16, borderRadius: 18, backgroundColor: c.creme2 },
});
