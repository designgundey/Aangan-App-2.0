import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Box, Button, Icon, MenuIcon, Option, useAg, useAgStyles, type Ag, type IconName } from '@/ag';
import { GstDetails, PriceBreakup } from '@/components';
import type { GstDraft } from '@/lib/gstin';
import { useI18n } from '@/i18n';
import { isFreeHostType, isSmallHostType, rupees, useHostPlanPrice } from '@/lib/prices';

export type StartMode = 'later' | 'now';

/** Which pricing card a business type sees: homestays and drivers, shops and restaurants, guides. */
export function planCardKind(type?: string | null): 'Full' | 'Small' | 'Guide' {
  if (type === 'guide') return 'Guide';
  return isSmallHostType(type) || isFreeHostType(type) ? 'Small' : 'Full';
}

const KIND_ICON: Record<ReturnType<typeof planCardKind>, IconName> = { Full: 'home', Small: 'cup', Guide: 'trek' };

/**
 * The host pricing card (pricing cards, 2026-11-08), in the website's Aangan 2.0 parts: a creme
 * box with the accent icon and eyebrow, the yearly price, the two ways to start as one-tap
 * options (Pay later: go live free, pay after the first bookings; Pay now, with its GST breakup
 * under it before anything is charged), the mini-website note and one primary button. ₹499 a year
 * for homestays, drivers and guides, ₹99 for cafes, billed once a year per listing. The Pay now
 * button carries no price (owner, 2026-11-25): the price is on the card above it. Pay now also
 * takes the optional GST details, as every plan payment on the website does (GstDetails).
 */
export function HostPlanOffer({ type, mode, onMode, graceBookings, onStart, busy, gst, onGst, gstTried }: {
  type?: string | null;
  mode: StartMode;
  onMode: (mode: StartMode) => void;
  graceBookings: number;
  onStart: () => void;
  busy: boolean;
  gst: GstDraft;
  onGst: (next: GstDraft) => void;
  /** Pay now was pressed: show what is wrong with the GST details. */
  gstTried: boolean;
}) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const plan = useHostPlanPrice(type);
  const kind = planCardKind(type);
  const price = rupees(plan.base);

  return (
    <Box testID="host-plan-offer" style={{ gap: 0 }}>
      <View style={styles.head}>
        <MenuIcon icon={KIND_ICON[kind]} />
        <AgText variant="eyebrow" style={{ flex: 1 }}>{t(`planCardEyebrow${kind}`)}</AgText>
      </View>
      <AgText variant="question" accessibilityRole="header" style={{ marginTop: 14 }}>
        {t(`planCardTitle${kind}`)}
      </AgText>
      <View style={styles.priceRow}>
        <AgText variant="hero" color={c.r} testID="host-plan-price">{price}</AgText>
        <AgText variant="small" style={{ flexShrink: 1 }}>{t('planCardPerYear')}</AgText>
      </View>
      {kind !== 'Full' ? (
        <AgText variant="body" style={{ marginTop: 8 }}>
          {t(`planCardBody${kind}` as 'planCardBodySmall')}
        </AgText>
      ) : null}

      <AgText variant="label" style={{ marginTop: 20 }}>{t('planCardChoose')}</AgText>
      <View style={{ gap: 10, marginTop: 10 }} accessibilityRole="radiogroup">
        <Option
          on={mode === 'later'}
          icon="hourglass"
          title={t('planCardLaterTitle')}
          sub={t(kind === 'Small' ? 'planCardLaterBodySmall' : 'planCardLaterBody', { price, count: graceBookings })}
          onPress={() => onMode('later')}
          testID="plan-later"
        />
        <Option
          on={mode === 'now'}
          icon="badge"
          title={t('planCardNowTitle')}
          sub={t('planCardNowBody', { price })}
          onPress={() => onMode('now')}
          testID="plan-now"
        />
      </View>
      {mode === 'now' ? (
        <>
          <PriceBreakup breakup={plan} label={t('priceHostFirstYear')} style={{ marginTop: 12 }} />
          <View style={{ marginTop: 12 }}>
            <GstDetails value={gst} onChange={onGst} showErrors={gstTried} />
          </View>
        </>
      ) : null}

      <View style={styles.site}>
        <Icon name="globe" size={22} color={c.r} />
        <AgText variant="small" color={c.inkStrong} style={{ flex: 1 }}>
          <AgText variant="small" color={c.inkStrong} style={styles.lead}>{t('planCardSiteLead')}</AgText>{' '}
          {t(`planCardSite${kind}`)}
        </AgText>
      </View>

      <Button
        variant="primary"
        go
        block
        label={busy ? t('planJoining') : mode === 'later' ? t(`planCardCtaLater${kind}`) : t('planCardCtaNow')}
        disabled={busy}
        onPress={onStart}
        testID="host-plan-start"
        style={{ marginTop: 20 }}
      />
    </Box>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8, marginTop: 6 },
  site: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 16, padding: 16, borderRadius: 18, backgroundColor: c.creme2 },
  lead: { fontFamily: 'NotoSans_600SemiBold' },
});
