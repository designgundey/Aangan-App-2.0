import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { AgText, Icon, useAg, useAgStyles, type Ag } from '@/ag';
import { getHostSignupInfo, type HostSignupInfo } from '@/api/endpoints';
import { isApiEnabled } from '@/api/client';
import { Touch, Txt } from '@/components';
import { useI18n } from '@/i18n';
import {
  DESCRIPTION_CHIPS,
  PRICE_SUGGESTIONS,
  chipOn,
  helpWhatsAppLink,
  isHostType,
  toggleDescriptionChip,
} from '@/lib/hostQuickFill';
import { radius, touch } from '@/theme';

/**
 * Tap-to-fill pieces of the quick host sign-up, for hosts who find typing hard. The website has
 * the same ones (frontend/src/components/provider/onboard/QuickFill.tsx); both read
 * lib/hostQuickFill.ts.
 */

function Pill({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID?: string }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.pill, on && styles.pillOn]}
      testID={testID}
    >
      <AgText variant="buttonSmall" color={on ? c.onR : c.inkStrong}>
        {label}
      </AgText>
    </Touch>
  );
}

/** Phrases that write the description for the host. Typed words are kept. */
export function DescriptionChips({
  type,
  text,
  place,
  onChange,
}: {
  type: string;
  text: string;
  place?: string;
  onChange: (next: string) => void;
}) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  if (!isHostType(type)) return null;
  return (
    <View style={styles.block} testID="description-chips">
      <AgText variant="small" style={styles.hint}>
        {t('quickTapDescribe')}
      </AgText>
      <View style={styles.row}>
        {DESCRIPTION_CHIPS[type].map((chip) => (
          <Pill
            key={chip}
            label={chip}
            on={chipOn(text, chip)}
            onPress={() => onChange(toggleDescriptionChip(text, chip, type, place))}
          />
        ))}
      </View>
    </View>
  );
}

/** Common prices as one-tap choices. */
export function PriceChips({ type, value, onPick }: { type: string; value: string; onPick: (v: string) => void }) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  if (!isHostType(type)) return null;
  return (
    <View style={styles.block} testID="price-chips">
      <AgText variant="small" style={styles.hint}>
        {t('quickTapPrice')}
      </AgText>
      <View style={styles.row}>
        {PRICE_SUGGESTIONS[type].map((p) => (
          <Pill
            key={p}
            label={`₹${p.toLocaleString('en-IN')}`}
            on={String(p) === value.trim()}
            onPress={() => onPick(String(p))}
          />
        ))}
      </View>
    </View>
  );
}

const FALLBACK: HostSignupInfo = { support_phone: null, grace_bookings: 2 };
let cached: Promise<HostSignupInfo> | null = null;

/** The help number and the free bookings, read once per app run (GET /app/host-signup). */
export function useHostSignupInfo(): HostSignupInfo {
  const [info, setInfo] = useState<HostSignupInfo>(FALLBACK);
  useEffect(() => {
    if (!isApiEnabled()) return;
    let live = true;
    cached ??= getHostSignupInfo().catch(() => {
      cached = null;
      return FALLBACK;
    });
    void cached.then((d) => {
      if (live && d) setInfo({ ...FALLBACK, ...d });
    });
    return () => {
      live = false;
    };
  }, []);
  return info;
}

/**
 * "Support": a chat with the team on WhatsApp, message written (the website's quiet underlined
 * link beside Next, .ag-onboard-help). Hidden without a number.
 */
export function HelpWhatsApp({ type, name, phone }: { type?: string; name?: string; phone?: string }) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { support_phone } = useHostSignupInfo();
  const link = helpWhatsAppLink(support_phone, { type: isHostType(type) ? type : null, name, phone });
  if (!link) return null;
  return (
    <Touch
      accessibilityRole="link"
      accessibilityLabel={t('wzHelpAria')}
      onPress={() => void Linking.openURL(link)}
      style={styles.help}
      testID="host-help-whatsapp"
    >
      <Icon name="wa" size={18} color={c.ok} />
      <AgText variant="buttonSmall" style={styles.helpText}>
        {t('wzHelp')}
      </AgText>
    </Touch>
  );
}

/** The big "I am here now" button: the phone's position, no typing and no map. */
export function HereNowButton({ busy, onPress }: { busy: boolean; onPress: () => void }) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={t('quickHereNow')}
      disabled={busy}
      onPress={onPress}
      style={styles.here}
      testID="location-here"
    >
      {busy ? <ActivityIndicator color={c.onR} /> : null}
      <Txt font="bodyBold" size={14} color={c.onR}>
        {busy ? t('quickLocating') : `📍 ${t('quickHereNow')}`}
      </Txt>
    </Touch>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  block: {},
  hint: { marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // .ag-onboard-pchip: a blush pill, filled with the accent when on.
  pill: {
    minHeight: touch,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.blush2,
    backgroundColor: c.blush,
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: c.r, borderColor: c.r },
  help: {
    minHeight: touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  helpText: { textDecorationLine: 'underline', textDecorationColor: c.outline },
  here: {
    marginTop: 14,
    minHeight: touch,
    borderRadius: radius.pill,
    backgroundColor: c.r,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
