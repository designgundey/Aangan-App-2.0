import React, { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { Touch, Txt } from '@/components';
import { HOST_TYPES, hostJoinLink, type HostType } from '@/lib/hostQuickFill';
import { WEB_BASE } from '@/lib/legal';
import { radius, touch } from '@/theme';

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
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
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
      <Txt font="bodyBold" size={11} color={c.inkMuted} letterSpacing={1.2}>
        INVITE A HOST
      </Txt>
      <Txt size={13} lineHeight={19} color={c.inkMuted} style={{ marginTop: 6 }}>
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
              <Txt font="bodyBold" size={12.5} color={on ? c.onR : c.inkStrong}>
                {TYPE_LABEL[tp]}
              </Txt>
            </Touch>
          );
        })}
      </View>
      <Txt size={11.5} color={c.inkStrong} numberOfLines={2} style={styles.link} selectable testID="invite-host-link">
        {link}
      </Txt>
      <Touch accessibilityRole="button" accessibilityLabel="Share host link" onPress={() => void share()} style={styles.share} testID="invite-host-share">
        <Txt font="bodyBold" size={13.5} color={c.onR}>
          Share link
        </Txt>
      </Touch>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: {
    marginTop: 16,
    padding: 16,
    borderRadius: radius.cardSm,
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.surface,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  pill: {
    minHeight: touch,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.surface,
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: c.r, borderColor: c.r },
  link: { marginTop: 10, padding: 10, borderRadius: radius.chip, backgroundColor: c.page },
  share: {
    marginTop: 10,
    minHeight: touch,
    borderRadius: radius.pill,
    backgroundColor: c.r,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
