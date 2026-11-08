import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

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
import { colors, radius, touch } from '@/theme';

/**
 * Tap-to-fill pieces of the quick host sign-up, for hosts who find typing hard. The website has
 * the same ones (frontend/src/components/provider/onboard/QuickFill.tsx); both read
 * lib/hostQuickFill.ts.
 */

function Pill({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID?: string }) {
  return (
    <Touch
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.pill, on && styles.pillOn]}
      testID={testID}
    >
      <Txt font="bodyBold" size={12.5} color={on ? colors.cream : colors.text}>
        {label}
      </Txt>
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
  if (!isHostType(type)) return null;
  return (
    <View style={styles.block} testID="description-chips">
      <Txt size={11.5} color={colors.textMuted} style={styles.hint}>
        {t('quickTapDescribe')}
      </Txt>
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
  if (!isHostType(type)) return null;
  return (
    <View style={styles.block} testID="price-chips">
      <Txt size={11.5} color={colors.textMuted} style={styles.hint}>
        {t('quickTapPrice')}
      </Txt>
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

/** WhatsApp's own green, for the help button's outline and words. */
const WHATSAPP = '#128C4A';

const FALLBACK: HostSignupInfo = { support_phone: null, grace_bookings: 3 };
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

/** "Need help? WhatsApp us": a chat with the team, message written. Hidden without a number. */
export function HelpWhatsApp({ type, name, phone }: { type?: string; name?: string; phone?: string }) {
  const { t } = useI18n();
  const { support_phone } = useHostSignupInfo();
  const link = helpWhatsAppLink(support_phone, { type: isHostType(type) ? type : null, name, phone });
  if (!link) return null;
  return (
    <Touch
      accessibilityRole="link"
      accessibilityLabel={t('quickHelp')}
      onPress={() => void Linking.openURL(link)}
      style={styles.help}
      testID="host-help-whatsapp"
    >
      <Txt font="bodyBold" size={13.5} color={WHATSAPP}>
        {t('quickHelp')}
      </Txt>
    </Touch>
  );
}

/** The big "I am here now" button: the phone's position, no typing and no map. */
export function HereNowButton({ busy, onPress }: { busy: boolean; onPress: () => void }) {
  const { t } = useI18n();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={t('quickHereNow')}
      disabled={busy}
      onPress={onPress}
      style={styles.here}
      testID="location-here"
    >
      {busy ? <ActivityIndicator color={colors.cream} /> : null}
      <Txt font="bodyBold" size={14} color={colors.cream}>
        {busy ? t('quickLocating') : `📍 ${t('quickHereNow')}`}
      </Txt>
    </Touch>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 8 },
  hint: { marginBottom: 6, marginLeft: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    minHeight: touch,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: colors.button, borderColor: colors.button },
  help: {
    marginTop: 14,
    minHeight: touch,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: WHATSAPP,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  here: {
    marginTop: 14,
    minHeight: touch,
    borderRadius: radius.pill,
    backgroundColor: colors.button,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
