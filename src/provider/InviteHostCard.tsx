import React, { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { Touch, Txt } from '@/components';
import { HOST_TYPES, hostJoinLink, type HostType } from '@/lib/hostQuickFill';
import { WEB_BASE } from '@/lib/legal';
import { colors, radius, touch } from '@/theme';

const TYPE_LABEL: Record<HostType, string> = {
  homestay: 'Homestay',
  driver: 'Driver',
  guide: 'Guide',
  cafe: 'Cafe',
  shop: 'Shop',
};

/**
 * "Invite a host", as on the website (InviteHostLink): the shortcut link to host sign-up with the
 * business type picked and the inviter's code filled in. Sent on WhatsApp, or printed as a QR code.
 */
export function InviteHostCard({ code }: { code: string }) {
  const [type, setType] = useState<HostType>('homestay');
  const link = hostJoinLink(WEB_BASE, { type, ref: code });

  const share = async () => {
    try {
      await Share.share({ message: `List your ${TYPE_LABEL[type].toLowerCase()} on aangan for free: ${link}` });
    } catch {
      /* closed */
    }
  };

  return (
    <View style={styles.card} testID="invite-host">
      <Txt font="bodyBold" size={11} color={colors.textMuted} letterSpacing={1.2}>
        INVITE A HOST
      </Txt>
      <Txt size={13} lineHeight={19} color={colors.textMuted} style={{ marginTop: 6 }}>
        Know a homestay, driver or cafe? Send them this link. It opens a short sign-up with their business
        type already picked.
      </Txt>
      <View style={styles.row} accessibilityRole="radiogroup">
        {HOST_TYPES.map((tp) => {
          const on = type === tp;
          return (
            <Touch
              key={tp}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={TYPE_LABEL[tp]}
              onPress={() => setType(tp)}
              style={[styles.pill, on && styles.pillOn]}
            >
              <Txt font="bodyBold" size={12.5} color={on ? colors.cream : colors.text}>
                {TYPE_LABEL[tp]}
              </Txt>
            </Touch>
          );
        })}
      </View>
      <Txt size={11.5} color={colors.text} numberOfLines={2} style={styles.link} selectable testID="invite-host-link">
        {link}
      </Txt>
      <Touch accessibilityRole="button" accessibilityLabel="Share host link" onPress={() => void share()} style={styles.share} testID="invite-host-share">
        <Txt font="bodyBold" size={13.5} color={colors.cream}>
          Share link
        </Txt>
      </Touch>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 16,
    padding: 16,
    borderRadius: radius.cardSm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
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
  link: { marginTop: 10, padding: 10, borderRadius: radius.chip, backgroundColor: colors.bg },
  share: {
    marginTop: 10,
    minHeight: touch,
    borderRadius: radius.pill,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
