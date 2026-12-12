import { LinearGradient } from 'expo-linear-gradient';
import { SealCheck } from 'phosphor-react-native/src/icons/SealCheck';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { radius } from '@/theme';

import { Logo } from './Logo';
import { Txt } from './Txt';
import { useAg, useAgStyles, type Ag } from '@/ag/ThemeProvider';

export type PassCardStatus = 'lifetime' | 'limited' | 'inactive';

/** "AG-4F9A21" from the account id, so the card reads as a membership without inventing a number. */
export function memberCode(id: string | undefined): string {
  const tail = (id ?? '').replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase();
  return tail ? `AG-${tail}` : 'AG-••••••';
}

/**
 * The aangan pass drawn as a membership card: brand mark, holder, member number and validity.
 * Purely presentational — the three states come from the same flags the pass and profile screens
 * already derive, so the card can never disagree with what the server will allow.
 */
export function PassCard({
  status,
  name,
  memberId,
  until,
  kindLabel,
  holderLabel,
  validityLabel,
  badgeLabel,
}: {
  status: PassCardStatus;
  name: string;
  memberId?: string;
  /** Formatted expiry, only read for `limited`. */
  until?: string;
  /** Overrides for the host plan card, which reuses this layout. */
  kindLabel?: string;
  holderLabel?: string;
  validityLabel?: string;
  badgeLabel?: string;
}) {
  const styles = useAgStyles(makeStyles);
  const { t } = useI18n();
  const { c } = useAg();
  const active = status !== 'inactive';
  const validity =
    status === 'lifetime'
      ? t('passCardLifetime')
      : status === 'limited'
        ? (until ?? '')
        : (validityLabel ?? t('passCardNotActive'));
  // The website's member card (.ag-mcard): the accent into its press shade; greys while inactive.
  // The inactive greys are a fixed dark card under fixed white text, painted the same in both modes.
  const gradient: readonly [string, string, string] = active
    ? [c.r, c.rPress, c.rPress]
    : ['#6B6B6B', '#4A4A4A', '#3A3A3A'];

  return (
    <View
      accessible
      accessibilityLabel={`${t('passName')}. ${name}. ${memberCode(memberId)}. ${validity}`}
      style={styles.shadow}
    >
      <LinearGradient
        colors={gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        {/* Decorative rings, clipped by the card — the same device printed cards use. */}
        <View style={[styles.ring, styles.ringBig]} />
        <View style={[styles.ring, styles.ringSmall]} />
        <View style={[styles.sheen, { backgroundColor: active ? 'rgba(240,185,11,0.30)' : 'transparent' }]} />

        <View style={styles.top}>
          <View style={styles.brand}>
            <Logo size={30} style={{ borderRadius: 8 }} />
            <View>
              <Txt font="displayBlack" size={16} color={c.onR} style={{ letterSpacing: -0.2 }}>
                aangan
              </Txt>
              <Txt font="bodyBold" size={9.5} color="rgba(255,255,255,0.85)" style={{ letterSpacing: 1.6 }}>
                {kindLabel ?? t('passCardKind')}
              </Txt>
            </View>
          </View>
          <View style={[styles.badge, active ? styles.badgeOn : styles.badgeOff]}>
            {active ? <SealCheck size={13} weight="fill" color={c.rPress} /> : null}
            <Txt font="bodyBold" size={11} color={active ? c.rPress : 'rgba(255,255,255,0.78)'}>
              {badgeLabel ?? (active ? t('passBadgeActive') : t('passBadgeInactive'))}
            </Txt>
          </View>
        </View>

        <View style={styles.chip} />

        <Txt font="bodyBold" size={15} color={c.onR} style={styles.number}>
          {memberCode(memberId)}
        </Txt>

        <View style={styles.bottom}>
          <View style={{ flexShrink: 1 }}>
            <Txt font="bodyBold" size={9.5} color="rgba(255,255,255,0.85)" style={styles.cap}>
              {holderLabel ?? t('passCardHolder')}
            </Txt>
            <Txt font="displayBold" size={16} color={c.onR} numberOfLines={1}>
              {name || t('passCardGuest')}
            </Txt>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt font="bodyBold" size={9.5} color="rgba(255,255,255,0.85)" style={styles.cap}>
              {status === 'limited' ? t('passCardValidUntil') : t('passCardValid')}
            </Txt>
            <Txt font="displayBold" size={16} color={active ? c.onR : 'rgba(255,255,255,0.78)'}>
              {validity}
            </Txt>
          </View>
        </View>
      </LinearGradient>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  shadow: {
    // A black drop shadow under the card, the same in both modes.
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  card: {
    aspectRatio: 1.586,
    borderRadius: radius.panel,
    padding: 18,
    overflow: 'hidden',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.30)',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 999,
  },
  ringBig: { width: 260, height: 260, right: -90, top: -110 },
  ringSmall: { width: 150, height: 150, right: -20, bottom: -90 },
  sheen: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  badgeOn: { backgroundColor: c.rTint },
  badgeOff: { backgroundColor: 'rgba(255,255,255,0.12)' },
  chip: {
    width: 38,
    height: 28,
    borderRadius: 6,
    backgroundColor: 'rgba(240,185,11,0.30)',
    borderWidth: 1,
    borderColor: 'rgba(240,185,11,0.55)',
  },
  number: { letterSpacing: 2.4 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 },
  cap: { letterSpacing: 1.4, marginBottom: 2 },
});
